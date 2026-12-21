import dotenv from 'dotenv';
dotenv.config();

import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ESG_AUDIT_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: {
      type: 'string',
      description: 'Concise 2-3 sentence audit verdict summarizing credibility and key gaps.',
    },
    greenwashingRiskScore: {
      type: 'number',
      description: 'Overall greenwashing risk from 0 (fully credible, assured) to 100 (severe greenwashing).',
    },
    riskLevel: {
      type: 'string',
      enum: ['Low', 'Moderate', 'High', 'Severe'],
    },
    dimensions: {
      type: 'object',
      properties: {
        specificityScore: {
          type: 'number',
          description: '0-100: Quantitative numbers, exact units, and explicit baseline comparisons.',
        },
        evidenceAssuranceScore: {
          type: 'number',
          description: '0-100: Independent third-party assurance (ISO 14064-3, SBTi, external auditor).',
        },
        timeBoundScore: {
          type: 'number',
          description: '0-100: Explicit baseline years, milestone years, and interim targets.',
        },
        scopeCompletenessScore: {
          type: 'number',
          description: '0-100: Inclusion of Scope 1, Scope 2, and material Scope 3 value-chain categories.',
        },
      },
      required: [
        'specificityScore',
        'evidenceAssuranceScore',
        'timeBoundScore',
        'scopeCompletenessScore',
      ],
    },
    extractedMetrics: {
      type: 'array',
      description: 'Structured quantitative sustainability metrics extracted verbatim from the document.',
      items: {
        type: 'object',
        properties: {
          metric: { type: 'string' },
          value: { type: 'string' },
          baselineOrTarget: { type: 'string' },
          year: { type: 'string' },
          scope: {
            type: 'string',
            enum: ['Scope 1', 'Scope 2', 'Scope 3', 'Water', 'Waste', 'Packaging', 'Energy', 'General'],
          },
          verificationStatus: {
            type: 'string',
            enum: ['Third-Party Assured', 'Self-Reported', 'Aspirational Target', 'Unverified'],
          },
          exactQuote: { type: 'string' },
        },
        required: [
          'metric',
          'value',
          'baselineOrTarget',
          'year',
          'scope',
          'verificationStatus',
          'exactQuote',
        ],
      },
    },
    flaggedClaims: {
      type: 'array',
      description: 'Specific sentences exhibiting greenwashing patterns or disclosure weaknesses.',
      items: {
        type: 'object',
        properties: {
          quote: { type: 'string' },
          pattern: {
            type: 'string',
            enum: [
              'Vagueness / Cheap Talk',
              'Cherry-Picking / Scope Omission',
              'No Proof / Unverified Claim',
              'Aspirational Hedge',
              'Hidden Trade-off',
              'Irrelevance',
            ],
          },
          severity: {
            type: 'string',
            enum: ['Low', 'Medium', 'High'],
          },
          explanation: { type: 'string' },
          auditRecommendation: { type: 'string' },
        },
        required: ['quote', 'pattern', 'severity', 'explanation', 'auditRecommendation'],
      },
    },
    credibleCommitments: {
      type: 'array',
      description: 'Well-substantiated commitments backed by numbers, standards, or timelines.',
      items: {
        type: 'object',
        properties: {
          statement: { type: 'string' },
          supportingEvidence: { type: 'string' },
        },
        required: ['statement', 'supportingEvidence'],
      },
    },
  },
  required: [
    'executiveSummary',
    'greenwashingRiskScore',
    'riskLevel',
    'dimensions',
    'extractedMetrics',
    'flaggedClaims',
    'credibleCommitments',
  ],
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'carbonchain-api' });
  });

  /**
   * POST /api/esg/analyze
   * Multi-dimensional ESG metric extraction + greenwashing audit powered by Gemini Interactions API.
   * Supports raw report text OR native multimodal PDF document upload (base64).
   */
  app.post('/api/esg/analyze', async (req: Request, res: Response) => {
    try {
      const { text, pdfBase64, fileName, companyName } = req.body ?? {};

      const cleanCompany =
        typeof companyName === 'string' && companyName.trim().length > 0
          ? companyName.trim().slice(0, 120)
          : 'Unnamed Entity';

      const hasText = typeof text === 'string' && text.trim().length >= 20;
      const hasPdf = typeof pdfBase64 === 'string' && pdfBase64.trim().length >= 64;

      if (!hasText && !hasPdf) {
        res.status(400).json({
          error:
            'Please provide at least 20 characters of ESG report text or upload a valid PDF document.',
        });
        return;
      }

      if (hasText && text.length > 100_000) {
        res.status(400).json({
          error: 'Report text exceeds the 100,000-character limit. Please trim to key disclosure sections.',
        });
        return;
      }

      if (hasPdf) {
        // Basic PDF size guard (~9 MB decoded max) and strict base64 validation
        if (pdfBase64.length > 12_500_000) {
          res.status(413).json({
            error: 'Uploaded PDF is too large (max ~9 MB). Please upload an executive summary or shorter excerpt.',
          });
          return;
        }
        const cleanedB64 = pdfBase64.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(cleanedB64)) {
          res.status(400).json({ error: 'Invalid PDF encoding received.' });
          return;
        }
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets to run live ESG audits.',
        });
        return;
      }

      const systemInstruction = `You are a rigorous ESG assurance auditor specializing in corporate sustainability disclosure verification, modeled on ClimateBERT "Cheap Talk and Cherry-Picking" taxonomy (Bingler et al., 2022), ISO 14083 / GHG Protocol Scope 1-3 standards, and EU Directive 2024/825 anti-greenwashing rules.

Rules:
1. Extract ONLY quantitative metrics actually present in the supplied document or text. Copy exact verbatim short quotes into "exactQuote". Do NOT invent numbers.
2. Score the 4 dimensions rigorously (0-100):
   - specificityScore: Concrete numbers, units, baselines? Generic adjectives ("eco-friendly", "green", "deeply care") score < 25.
   - evidenceAssuranceScore: Third-party audit/ISO 14064-3/SBTi? Absent proof scores < 20.
   - timeBoundScore: Explicit baseline year and target year? Vague "in the future" scores < 25.
   - scopeCompletenessScore: Covers Scope 1, 2, AND material Scope 3 (especially freight/supply chain)? Explicitly omitting Scope 3 penalizes heavily.
3. Compute greenwashingRiskScore inversely reflecting credibility (higher = greater greenwashing risk).
4. Flag concrete questionable phrases with verbatim quotes and actionable audit remediation.
5. Keep all text concise, factual, and professional.`;

      const promptHeader = `Conduct a structured ESG disclosure extraction and greenwashing audit for "${cleanCompany}"${
        typeof fileName === 'string' && fileName.trim()
          ? ` (source file: ${fileName.trim().slice(0, 120)})`
          : ''
      }.`;

      const inputContent = hasPdf
        ? [
            {
              type: 'document' as const,
              mime_type: 'application/pdf',
              data: (pdfBase64 as string).replace(/\s+/g, ''),
            },
            {
              type: 'text' as const,
              text: `${promptHeader} Analyze the attached PDF tables, charts, and prose thoroughly.`,
            },
          ]
        : [
            {
              type: 'text' as const,
              text: `${promptHeader}\n\nReport Text:\n"""\n${(text as string).trim()}\n"""`,
            },
          ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputContent,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ESG_AUDIT_SCHEMA,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({
          error: 'The AI model returned an empty response. Please try again with a clearer excerpt.',
        });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json({
        audit: parsed,
        meta: {
          companyName: cleanCompany,
          sourceType: hasPdf ? 'pdf' : 'text',
          fileName: hasPdf && typeof fileName === 'string' ? fileName.trim().slice(0, 120) : undefined,
          analyzedAt: new Date().toISOString(),
          model: 'gemini-helium',
        },
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const msg = errorObj?.message || 'Unexpected error during ESG analysis.';
      console.error('[ESG Analyze Error]', status, msg);

      if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error:
            'API key validation failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'API quota reached. Please wait briefly or verify billing tier in Settings > Secrets.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `Analysis failed: ${msg}`,
      });
    }
  });

  // Dev Vite middlewares vs production static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CarbonChain server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CarbonChain server:', err);
  process.exit(1);
});
