/**
 * CarbonChain Supplier Sustainability Ranking Engine
 * Contrasts the academically optimal Entropy-Weighted TOPSIS (Hwang & Yoon, 1981)
 * Multi-Criteria Decision Analysis (MCDA) against unsupervised KMeans Clustering
 * + Silhouette Coefficient (Rousseeuw, 1987).
 */

export type SupplierTier = 'Leader' | 'Developing' | 'High Risk';

export interface SupplierRecord {
  id: string;
  name: string;
  region: string;
  category: string;
  /** Cost criterion: kg CO2e per metric tonne of output (lower is better) */
  carbonIntensity: number;
  /** Benefit criterion: % recycled/recovered material rate (0..100) */
  recyclingRate: number;
  /** Cost criterion: m3 water consumed per tonne of output (lower is better) */
  waterIntensity: number;
  /** Benefit criterion: % renewable electricity share (0..100) */
  renewableShare: number;
  /** Benefit criterion: 0..100 third-party ESG assurance & ISO 14064 score */
  assuranceScore: number;
  annualSpendUsdM: number;
  hasSbti: boolean;
}

export interface CriterionWeights {
  carbonIntensity: number;
  recyclingRate: number;
  waterIntensity: number;
  renewableShare: number;
  assuranceScore: number;
}

export const DEFAULT_WEIGHTS: CriterionWeights = {
  carbonIntensity: 0.35,
  recyclingRate: 0.2,
  waterIntensity: 0.15,
  renewableShare: 0.15,
  assuranceScore: 0.15,
};

export interface RankedSupplier extends SupplierRecord {
  topsisScore: number; // Closeness coefficient C_i in [0, 1]
  topsisRank: number;
  topsisTier: SupplierTier;
  distanceToIdeal: number;
  distanceToAntiIdeal: number;
  kmeansCluster: number; // 0, 1, 2
  kmeansLabel: SupplierTier;
  tierDisagreement: boolean;
  /** Contribution flag when extreme water/carbon outlier distorts KMeans centroids */
  isOutlier: boolean;
}

export interface SupplierAnalysisOutput {
  ranked: RankedSupplier[];
  entropyWeights: CriterionWeights;
  activeWeights: CriterionWeights;
  silhouetteScore: number;
  disagreementCount: number;
  outlierIds: string[];
}

const KEYS: Array<keyof CriterionWeights> = [
  'carbonIntensity',
  'recyclingRate',
  'waterIntensity',
  'renewableShare',
  'assuranceScore',
];

const IS_COST: Record<keyof CriterionWeights, boolean> = {
  carbonIntensity: true,
  recyclingRate: false,
  waterIntensity: true,
  renewableShare: false,
  assuranceScore: false,
};

/** Normalize user weights so they strictly sum to 1.0 */
export function normalizeWeights(weights: CriterionWeights): CriterionWeights {
  const sum = KEYS.reduce((acc, k) => acc + Math.max(0, weights[k]), 0);
  if (sum <= 0) return { ...DEFAULT_WEIGHTS };
  return {
    carbonIntensity: Math.max(0, weights.carbonIntensity) / sum,
    recyclingRate: Math.max(0, weights.recyclingRate) / sum,
    waterIntensity: Math.max(0, weights.waterIntensity) / sum,
    renewableShare: Math.max(0, weights.renewableShare) / sum,
    assuranceScore: Math.max(0, weights.assuranceScore) / sum,
  };
}

/**
 * Shannon Entropy objective weights (Zeleny, 1982; Hwang & Yoon, 1981).
 * Criteria with higher dispersion across suppliers receive higher objective weight.
 */
export function computeEntropyWeights(
  suppliers: SupplierRecord[]
): CriterionWeights {
  const m = suppliers.length;
  if (m <= 1) return { ...DEFAULT_WEIGHTS };

  const kConst = 1 / Math.log(m);
  const divergences: Record<keyof CriterionWeights, number> = {
    carbonIntensity: 0,
    recyclingRate: 0,
    waterIntensity: 0,
    renewableShare: 0,
    assuranceScore: 0,
  };

  for (const key of KEYS) {
    const vals = suppliers.map((s) => s[key]);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;

    // Directional min-max normalization into (0, 1] shifted to avoid log(0)
    const norm = vals.map((v) =>
      IS_COST[key] ? (max - v) / span : (v - min) / span
    );
    const total = norm.reduce((a, b) => a + b + 1e-6, 0);
    let entropy = 0;
    for (const n of norm) {
      const p = (n + 1e-6) / total;
      entropy -= p * Math.log(p);
    }
    entropy *= kConst;
    divergences[key] = Math.max(0, 1 - entropy);
  }

  return normalizeWeights(divergences);
}

/**
 * Detect statistical outliers via modified IQR rule on cost metrics (water/carbon)
 * to illustrate KMeans centroid sensitivity.
 */
function findOutlierIds(suppliers: SupplierRecord[]): string[] {
  const ids = new Set<string>();
  for (const key of ['waterIntensity', 'carbonIntensity'] as const) {
    const sorted = [...suppliers.map((s) => s[key])].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const upperFence = q3 + 1.5 * iqr;
    for (const s of suppliers) {
      if (s[key] > upperFence && iqr > 0) ids.add(s.id);
    }
  }
  return Array.from(ids);
}

/** Deterministic Euclidean KMeans (k=3) on unweighted z-score standardized features */
function runKMeansComparison(suppliers: SupplierRecord[]): {
  clusters: number[];
  clusterLabels: SupplierTier[];
  silhouette: number;
} {
  const n = suppliers.length;
  if (n < 3) {
    return {
      clusters: suppliers.map((_, i) => i % 3),
      clusterLabels: ['Leader', 'Developing', 'High Risk'],
      silhouette: 0,
    };
  }

  // Standardize raw features (mean=0, std=1) as typical naive KMeans pipelines do
  const matrix: number[][] = Array.from({ length: n }, () => []);
  const means: number[] = [];
  const stds: number[] = [];

  for (const key of KEYS) {
    const vals = suppliers.map((s) => s[key]);
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const variance =
      vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
    const std = Math.sqrt(variance) || 1;
    means.push(mean);
    stds.push(std);
    vals.forEach((v, i) => {
      matrix[i].push((v - mean) / std);
    });
  }

  // Deterministic initialization: lowest, median, highest carbon intensity
  const idxSorted = suppliers
    .map((s, idx) => ({ idx, c: s.carbonIntensity }))
    .sort((a, b) => a.c - b.c);
  const initIndices = [
    idxSorted[0].idx,
    idxSorted[Math.floor(n / 2)].idx,
    idxSorted[n - 1].idx,
  ];
  let centroids = initIndices.map((idx) => [...matrix[idx]]);
  const clusters = new Array<number>(n).fill(0);

  const dist = (a: number[], b: number[]) =>
    Math.sqrt(a.reduce((acc, v, d) => acc + (v - b[d]) ** 2, 0));

  for (let iter = 0; iter < 25; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < 3; c++) {
        const d = dist(matrix[i], centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (clusters[i] !== bestC) {
        clusters[i] = bestC;
        changed = true;
      }
    }
    if (!changed) break;
    // Recompute centroids
    const next = Array.from({ length: 3 }, () =>
      new Array<number>(KEYS.length).fill(0)
    );
    const counts = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const c = clusters[i];
      counts[c]++;
      for (let d = 0; d < KEYS.length; d++) next[c][d] += matrix[i][d];
    }
    for (let c = 0; c < 3; c++) {
      if (counts[c] > 0) {
        centroids[c] = next[c].map((v) => v / counts[c]);
      }
    }
  }

  // Post-hoc map unordered clusters to sustainability tiers by avg directional score
  const clusterScores = [0, 1, 2].map((c) => {
    const members = matrix.filter((_, i) => clusters[i] === c);
    if (members.length === 0) return -Infinity;
    const avg =
      members.reduce((sum, vec) => {
        const directional =
          -vec[0] + vec[1] - vec[2] + vec[3] + vec[4];
        return sum + directional;
      }, 0) / members.length;
    return avg;
  });

  const order = [0, 1, 2].sort((a, b) => clusterScores[b] - clusterScores[a]);
  const tierMap: Record<number, SupplierTier> = {
    [order[0]]: 'Leader',
    [order[1]]: 'Developing',
    [order[2]]: 'High Risk',
  };
  const clusterLabels = [0, 1, 2].map((c) => tierMap[c]);

  // Mean Silhouette coefficient (Rousseeuw, 1987)
  let silSum = 0;
  for (let i = 0; i < n; i++) {
    const own = clusters[i];
    const same = matrix.filter((_, j) => j !== i && clusters[j] === own);
    const a =
      same.length > 0
        ? same.reduce((s, v) => s + dist(matrix[i], v), 0) / same.length
        : 0;
    let b = Infinity;
    for (let c = 0; c < 3; c++) {
      if (c === own) continue;
      const other = matrix.filter((_, j) => clusters[j] === c);
      if (other.length === 0) continue;
      const meanD =
        other.reduce((s, v) => s + dist(matrix[i], v), 0) / other.length;
      if (meanD < b) b = meanD;
    }
    const s_i =
      same.length === 0 || !Number.isFinite(b)
        ? 0
        : (b - a) / Math.max(a, b, 1e-9);
    silSum += s_i;
  }

  return {
    clusters,
    clusterLabels,
    silhouette: Math.round((silSum / n) * 1000) / 1000,
  };
}

/**
 * Evaluate and rank suppliers via TOPSIS with optional Entropy-weighted override,
 * side-by-side with unsupervised KMeans comparison.
 */
export function evaluateSuppliers(
  suppliers: SupplierRecord[],
  manualWeights: CriterionWeights,
  useEntropyWeights: boolean
): SupplierAnalysisOutput {
  if (suppliers.length === 0) {
    return {
      ranked: [],
      entropyWeights: { ...DEFAULT_WEIGHTS },
      activeWeights: normalizeWeights(manualWeights),
      silhouetteScore: 0,
      disagreementCount: 0,
      outlierIds: [],
    };
  }

  const entropyWeights = computeEntropyWeights(suppliers);
  const activeWeights = useEntropyWeights
    ? entropyWeights
    : normalizeWeights(manualWeights);

  // Vector normalization (Hwang & Yoon, 1981)
  const denominators: Record<keyof CriterionWeights, number> = {
    carbonIntensity: 1,
    recyclingRate: 1,
    waterIntensity: 1,
    renewableShare: 1,
    assuranceScore: 1,
  };

  for (const key of KEYS) {
    const ss = suppliers.reduce((acc, s) => acc + s[key] ** 2, 0);
    denominators[key] = Math.sqrt(ss) || 1;
  }

  const weighted = suppliers.map((s) => {
    const row: Record<keyof CriterionWeights, number> = {
      carbonIntensity: 0,
      recyclingRate: 0,
      waterIntensity: 0,
      renewableShare: 0,
      assuranceScore: 0,
    };
    for (const key of KEYS) {
      row[key] = (s[key] / denominators[key]) * activeWeights[key];
    }
    return row;
  });

  // Positive Ideal Solution (PIS) and Negative Ideal Solution (NIS)
  const pis: Record<keyof CriterionWeights, number> = { ...weighted[0] };
  const nis: Record<keyof CriterionWeights, number> = { ...weighted[0] };

  for (const key of KEYS) {
    const col = weighted.map((r) => r[key]);
    const maxV = Math.max(...col);
    const minV = Math.min(...col);
    if (IS_COST[key]) {
      pis[key] = minV;
      nis[key] = maxV;
    } else {
      pis[key] = maxV;
      nis[key] = minV;
    }
  }

  const kmeans = runKMeansComparison(suppliers);
  const outlierIds = findOutlierIds(suppliers);
  const outlierSet = new Set(outlierIds);

  const scored = suppliers.map((s, i) => {
    let dPlusSq = 0;
    let dMinusSq = 0;
    for (const key of KEYS) {
      dPlusSq += (weighted[i][key] - pis[key]) ** 2;
      dMinusSq += (weighted[i][key] - nis[key]) ** 2;
    }
    const dPlus = Math.sqrt(dPlusSq);
    const dMinus = Math.sqrt(dMinusSq);
    const closeness =
      dPlus + dMinus > 0 ? dMinus / (dPlus + dMinus) : 0.5;

    const topsisTier: SupplierTier =
      closeness >= 0.65
        ? 'Leader'
        : closeness >= 0.42
        ? 'Developing'
        : 'High Risk';

    const kmeansCluster = kmeans.clusters[i];
    const kmeansLabel = kmeans.clusterLabels[kmeansCluster];

    return {
      ...s,
      topsisScore: Math.round(closeness * 1000) / 1000,
      topsisRank: 0,
      topsisTier,
      distanceToIdeal: Math.round(dPlus * 1000) / 1000,
      distanceToAntiIdeal: Math.round(dMinus * 1000) / 1000,
      kmeansCluster,
      kmeansLabel,
      tierDisagreement: topsisTier !== kmeansLabel,
      isOutlier: outlierSet.has(s.id),
    };
  });

  scored.sort((a, b) => b.topsisScore - a.topsisScore);
  scored.forEach((item, idx) => {
    item.topsisRank = idx + 1;
  });

  return {
    ranked: scored,
    entropyWeights,
    activeWeights,
    silhouetteScore: kmeans.silhouette,
    disagreementCount: scored.filter((s) => s.tierDisagreement).length,
    outlierIds,
  };
}
