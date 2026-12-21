import { useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { Upload, FileText, Loader2, AlertCircle, X } from 'lucide-react';
import { SAMPLE_ESG_EXCERPTS } from '../data/seedData';

export interface EsgAuditResponse {
  audit: {
    executiveSummary: string;
    greenwashingRiskScore: number;
    riskLevel: 'Low' | 'Moderate' | 'High' | 'Severe';
    dimensions: {
      specificityScore: number;
      evidenceAssuranceScore: number;
      timeBoundScore: number;
      scopeCompletenessScore: number;
    };
    extractedMetrics: Array<{
      metric: string;
      value: string;
      baselineOrTarget: string;
      year: string;
      scope: string;
      verificationStatus: string;
      exactQuote: string;
    }>;
    flaggedClaims: Array<{
      quote: string;
      pattern: string;
      severity: 'Low' | 'Medium' | 'High';
      explanation: string;
      auditRecommendation: string;
    }>;
    credibleCommitments: Array<{
      statement: string;
      supportingEvidence: string;
    }>;
  };
  meta: {
    companyName: string;
    sourceType: 'pdf' | 'text';
    fileName?: string;
    analyzedAt: string;
    model: string;
  };
}

interface EsgAuditViewProps {
  history: EsgAuditResponse[];
  onSaveAudit: (item: EsgAuditResponse) => void;
  dark: boolean;
}

function riskColor(level: string, dark = false): string {
  if (level === 'Severe' || level === 'High') return dark ? '#F87171' : '#B91C1C';
  if (level === 'Moderate') return dark ? '#FBBF24' : '#B45309';
  return dark ? '#34D399' : '#0D6B4F';
}

function RiskGauge({ score, level, dark }: { score: number; level: string; dark: boolean }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 46;
  const circ = Math.PI * r;
  const dash = (clamped / 100) * circ;
  const stroke = riskColor(level, dark);
  return (
    <div className="flex flex-col items-center shrink-0">
      <svg width="124" height="72" viewBox="0 0 124 72" role="img" aria-label={`Greenwashing risk score ${clamped} out of 100`}>
        <path
          d="M 16 62 A 46 46 0 0 1 108 62"
          fill="none"
          stroke={dark ? '#1D302B' : '#E3EAE8'}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 16 62 A 46 46 0 0 1 108 62"
          fill="none"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
        <text
          x="62"
          y="55"
          textAnchor="middle"
          fontSize="24"
          fontWeight="600"
          fontFamily="IBM Plex Mono, monospace"
          fill={dark ? '#E8F0ED' : '#0C1815'}
        >
          {clamped}
        </text>
      </svg>
      <p className="text-xs font-semibold -mt-1" style={{ color: stroke }}>
        {level} Risk
      </p>
    </div>
  );
}

export function EsgAuditView({ history, onSaveAudit, dark }: EsgAuditViewProps) {
  const [companyName, setCompanyName] = useState(SAMPLE_ESG_EXCERPTS[0].companyLabel);
  const [reportText, setReportText] = useState(SAMPLE_ESG_EXCERPTS[0].text);
  const [pdfFile, setPdfFile] = useState<{ name: string; sizeKb: number; base64: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EsgAuditResponse | null>(history[0] ?? null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = (file: File | undefined) => {
    setErrorMsg(null);
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Please upload a valid PDF document (.pdf).');
      return;
    }
    if (file.size > 9 * 1024 * 1024) {
      setErrorMsg('PDF exceeds the 9 MB limit. Please upload an executive summary or excerpt.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      setPdfFile({
        name: file.name,
        sizeKb: Math.round(file.size / 1024),
        base64: b64,
      });
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected PDF file.');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    setErrorMsg(null);
    if (!pdfFile && reportText.trim().length < 20) {
      setErrorMsg('Please paste at least 20 characters of ESG text or upload a PDF document.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/esg/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim() || 'Unnamed Entity',
          text: pdfFile ? undefined : reportText.trim(),
          pdfBase64: pdfFile ? pdfFile.base64 : undefined,
          fileName: pdfFile?.name,
        }),
      });
      const payload = await resp.json();
      if (!resp.ok) {
        setErrorMsg(payload?.error || `Audit request failed (HTTP ${resp.status}).`);
        return;
      }
      setResult(payload as EsgAuditResponse);
      onSaveAudit(payload as EsgAuditResponse);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `Network error contacting ESG analysis service: ${err.message}`
          : 'Network error contacting ESG analysis service.'
      );
    } finally {
      setLoading(false);
    }
  };

  const dimensionBars = result
    ? [
        { name: 'Specificity', score: result.audit.dimensions.specificityScore },
        { name: 'Evidence & Audit', score: result.audit.dimensions.evidenceAssuranceScore },
        { name: 'Time-Bound', score: result.audit.dimensions.timeBoundScore },
        { name: 'Scope 1–3 Coverage', score: result.audit.dimensions.scopeCompletenessScore },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Upload & Text Input */}
        <section className="lg:col-span-5 eco-panel rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Submit ESG Report or Claim
            </h2>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
              Uploads PDFs natively to preserve Scope 1–3 tables & layout (ClimateBERT + EU 2024/825 criteria)
            </p>
          </div>

          {/* Sample Illustrative Excerpts */}
          <div>
            <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1.5">
              Load Illustrative Disclosure Excerpt
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {SAMPLE_ESG_EXCERPTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setPdfFile(null);
                    setCompanyName(sample.companyLabel);
                    setReportText(sample.text);
                    setErrorMsg(null);
                  }}
                  className="text-left px-3 py-2 border border-[#DCE2E0] dark:border-[#243B34] rounded-md hover:bg-[#F7F9F8] dark:hover:bg-[#142621] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="text-xs font-medium text-[#0C1815] dark:text-[#E8F0ED]">{sample.label}</span>
                  <span className="text-[11px] text-[#4D5E59] dark:text-[#96ABA4] shrink-0">{sample.tag}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Company / Entity Name */}
          <div>
            <label htmlFor="esg-company" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
              Company / Entity Label
            </label>
            <input
              id="esg-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Global Retail Group"
              className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
            />
          </div>

          {/* Native PDF Upload */}
          <div>
            <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
              Upload ESG Report PDF (optional, max 9 MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="sr-only"
              aria-label="Upload ESG report PDF"
            />
            {pdfFile ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#E6F2ED] dark:bg-[#152E27] border border-[#C1E0D3] dark:border-[#245143] rounded-md text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#0D6B4F] dark:text-[#34D399] min-w-0 truncate">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{pdfFile.name}</span>
                  <span className="font-mono text-[#4D5E59] dark:text-[#96ABA4] shrink-0">({pdfFile.sizeKb} KB)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPdfFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove uploaded PDF"
                  className="text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#B91C1C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3.5 px-4 border border-dashed border-[#B0BEB9] dark:border-[#2A423A] hover:border-[#0D6B4F] dark:hover:border-[#34D399] rounded-md text-xs text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0D6B4F] dark:hover:text-[#34D399] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Select Sustainability PDF Document
              </button>
            )}
          </div>

          {/* Text Area */}
          {!pdfFile && (
            <div>
              <label htmlFor="esg-text" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Or Paste Report Excerpt / Marketing Claim
              </label>
              <textarea
                id="esg-text"
                rows={7}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                placeholder="Paste sustainability report text, Scope 1/2/3 disclosures, or environmental claims..."
                className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED] leading-relaxed"
              />
              <p className="mt-1 text-[11px] font-mono tabular-nums text-[#4D5E59] dark:text-[#8AA299]">
                {reportText.trim().length.toLocaleString()} characters
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEE2E2] dark:bg-[#3A191A] px-3 py-2.5 rounded-md"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleAnalyze}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0D6B4F] hover:bg-[#0A543E] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Auditing Disclosure...
              </>
            ) : (
              'Run Greenwashing & ESG Audit'
            )}
          </button>
        </section>

        {/* Right: Structured Audit Output */}
        <div className="lg:col-span-7 space-y-5">
          {loading ? (
            <div className="eco-panel rounded-xl p-6 space-y-4">
              <div className="h-5 w-48 bg-[#EDF1F0] dark:bg-[#192C27] rounded animate-pulse" />
              <div className="h-16 w-full bg-[#EDF1F0] dark:bg-[#192C27] rounded animate-pulse" />
              <div className="h-44 w-full bg-[#EDF1F0] dark:bg-[#192C27] rounded animate-pulse" />
              <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                Extracting quantitative claims, checking Scope 1–3 boundaries, and auditing against EU 2024/825 criteria...
              </p>
            </div>
          ) : !result ? (
            <div className="eco-panel rounded-xl p-10 text-center">
              <div className="mx-auto mb-3 w-12 h-12 rounded-xl bg-[#E6F2ED] dark:bg-[#152E27] flex items-center justify-center">
                <FileText className="w-6 h-6 text-[#0D6B4F] dark:text-[#34D399]" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Ready for Sustainability Audit
              </h3>
              <p className="mt-2 text-sm text-[#4D5E59] dark:text-[#96ABA4] max-w-md mx-auto">
                Upload a corporate ESG PDF or choose one of the illustrative excerpts on the left, then click Run Greenwashing & ESG Audit to extract verified metrics and flag vague claims.
              </p>
            </div>
          ) : (
            <>
              {/* Audit Score Summary */}
              <section className="eco-panel rounded-xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EDF1F0] dark:border-[#192C27] pb-4">
                  <div className="max-w-lg">
                    <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                      {result.meta.companyName} · {result.meta.sourceType.toUpperCase()}
                      {result.meta.fileName ? ` (${result.meta.fileName})` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                      Audit Verdict
                    </h3>
                    <p className="mt-1.5 text-sm text-[#4D5E59] dark:text-[#96ABA4] leading-relaxed">
                      {result.audit.executiveSummary}
                    </p>
                  </div>

                  <RiskGauge
                    score={result.audit.greenwashingRiskScore}
                    level={result.audit.riskLevel}
                    dark={dark}
                  />
                </div>

                {/* 4-Dimension Credibility Chart */}
                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-[#4D5E59] dark:text-[#96ABA4] mb-2">
                    Disclosure Credibility Dimensions (0–100, higher is better)
                  </h4>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={dimensionBars}
                        layout="vertical"
                        margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#1D302B' : '#E3EAE8'} horizontal={false} />
                        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: dark ? '#8AA299' : '#4D5E59' }} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={120}
                          tick={{ fontSize: 11, fill: dark ? '#E8F0ED' : '#0C1815' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: `1px solid ${dark ? '#1D302B' : '#DCE2E0'}`,
                            backgroundColor: dark ? '#0F1D1A' : '#FFFFFF',
                            color: dark ? '#E8F0ED' : '#0C1815',
                            fontSize: 12,
                          }}
                          formatter={(v) => [`${v}/100`, 'Score']}
                        />
                        <Bar dataKey="score" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                          {dimensionBars.map((d) => (
                            <Cell
                              key={d.name}
                              fill={d.score >= 70 ? '#0D6B4F' : d.score >= 40 ? '#B45309' : '#B91C1C'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              {/* Flagged Greenwashing Claims */}
              <section className="eco-panel rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#EDF1F0] dark:border-[#192C27]">
                  <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                    Flagged Claims ({result.audit.flaggedClaims.length})
                  </h3>
                </div>
                {result.audit.flaggedClaims.length === 0 ? (
                  <p className="p-5 text-sm text-[#0D6B4F] dark:text-[#34D399]">
                    No material greenwashing patterns detected in the supplied excerpt.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
                    {result.audit.flaggedClaims.map((claim, idx) => (
                      <li key={idx} className="p-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0C1815] dark:text-[#E8F0ED]">{claim.pattern}</span>
                          <span
                            className="font-semibold"
                            style={{
                              color:
                                claim.severity === 'High'
                                  ? dark ? '#F87171' : '#B91C1C'
                                  : claim.severity === 'Medium'
                                  ? dark ? '#FBBF24' : '#B45309'
                                  : dark ? '#96ABA4' : '#4D5E59',
                            }}
                          >
                            {claim.severity} Severity
                          </span>
                        </div>
                        <blockquote className="text-sm text-[#0C1815] dark:text-[#E8F0ED] italic">
                          “{claim.quote}”
                        </blockquote>
                        <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">{claim.explanation}</p>
                        <p className="text-xs text-[#0D6B4F] dark:text-[#34D399]">
                          Remediation: {claim.auditRecommendation}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Extracted Quantitative ESG Metrics */}
              <section className="eco-panel rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#EDF1F0] dark:border-[#192C27]">
                  <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                    Extracted Quantitative Metrics ({result.audit.extractedMetrics.length})
                  </h3>
                </div>
                {result.audit.extractedMetrics.length === 0 ? (
                  <p className="p-5 text-sm text-[#4D5E59] dark:text-[#96ABA4]">
                    No verifiable quantitative sustainability metrics were found in this disclosure.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                          <th className="py-2.5 px-5">Metric</th>
                          <th className="py-2.5 px-3">Value</th>
                          <th className="py-2.5 px-3">Scope</th>
                          <th className="py-2.5 px-3">Year</th>
                          <th className="py-2.5 px-5">Verification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
                        {result.audit.extractedMetrics.map((m, idx) => (
                          <tr key={idx} className="hover:bg-[#F7F9F8] dark:hover:bg-[#142621]">
                            <td className="py-2.5 px-5">
                              <p className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">{m.metric}</p>
                              <p className="text-[11px] text-[#4D5E59] dark:text-[#96ABA4] line-clamp-2">“{m.exactQuote}”</p>
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#0C1815] dark:text-[#E8F0ED] whitespace-nowrap">
                              {m.value}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#4D5E59] dark:text-[#96ABA4] whitespace-nowrap">{m.scope}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#4D5E59] dark:text-[#96ABA4] whitespace-nowrap">
                              {m.year}
                            </td>
                            <td className="py-2.5 px-5 text-xs whitespace-nowrap">
                              <span
                                className={
                                  m.verificationStatus === 'Third-Party Assured'
                                    ? 'text-[#0D6B4F] dark:text-[#34D399] font-medium'
                                    : 'text-[#4D5E59] dark:text-[#96ABA4]'
                                }
                              >
                                {m.verificationStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Credible Commitments */}
              {result.audit.credibleCommitments.length > 0 && (
                <section className="eco-panel rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED] mb-2.5">
                    Substantiated Commitments
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {result.audit.credibleCommitments.map((c, idx) => (
                      <li key={idx} className="border-b border-[#EDF1F0] dark:border-[#192C27] pb-2 last:border-b-0 last:pb-0">
                        <p className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">{c.statement}</p>
                        <p className="text-xs text-[#0D6B4F] dark:text-[#34D399] mt-0.5">{c.supportingEvidence}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {/* Audit History Strip */}
      {history.length > 0 && (
        <section className="eco-panel rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE2E0] dark:border-[#1D302B]">
            <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Recent Audits ({history.length})
            </h3>
          </div>
          <div className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
            {history.map((item, idx) => (
              <button
                key={`${item.meta.analyzedAt}-${idx}`}
                type="button"
                onClick={() => setResult(item)}
                className="w-full px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#F7F9F8] dark:hover:bg-[#142621] transition-colors cursor-pointer"
              >
                <div className="text-sm">
                  <span className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">{item.meta.companyName}</span>
                  <span className="mx-2 text-[#8B9AA0]" aria-hidden="true">·</span>
                  <span className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                    {item.meta.sourceType.toUpperCase()} · {new Date(item.meta.analyzedAt).toLocaleDateString()}
                  </span>
                </div>
                <span
                  className="text-xs font-mono tabular-nums font-semibold"
                  style={{ color: riskColor(item.audit.riskLevel, dark) }}
                >
                  {item.audit.greenwashingRiskScore}/100 ({item.audit.riskLevel})
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
