/**
 * CarbonChain Seasonal Emissions Forecasting Engine
 * Compares:
 *   1. Optimal: Holt-Winters Damped Trend Exponential Smoothing (ETS)
 *      with empirical residual prediction intervals (Hyndman & Athanasopoulos, 2021)
 *   2. Baseline (Prophet-style): Ordinary-least-squares linear trend + Fourier harmonics (k=2)
 * Includes honest 6-month holdout backtesting reporting MAE, RMSE, sMAPE, and MASE.
 */

export interface MonthlyEmissionPoint {
  period: string; // e.g. "2024-01"
  label: string;  // e.g. "Jan 24"
  actualTonnes: number;
  volumeIndex: number;
}

export interface ForecastScenario {
  /** Annual shipment volume growth % (-10..+25) */
  volumeGrowthPct: number;
  /** % of baseline air freight shifted to sea/rail (0..60) */
  modalShiftPct: number;
  /** SAF / HVO / renewable fuel adoption % (0..50) */
  cleanFuelPct: number;
}

export interface BacktestMetrics {
  mae: number;
  rmse: number;
  smape: number;
  mase: number;
}

export interface ForecastOutputPoint {
  period: string;
  label: string;
  actualTonnes: number | null;
  etsForecast: number | null;
  etsLower80: number | null;
  etsUpper80: number | null;
  prophetBaseline: number | null;
  scenarioAdjusted: number | null;
  isForecast: boolean;
}

export interface ForecastResult {
  series: ForecastOutputPoint[];
  etsMetrics: BacktestMetrics;
  prophetMetrics: BacktestMetrics;
  projectedAnnualBaseline: number;
  projectedAnnualScenario: number;
  annualAbatementTonnes: number;
  annualAbatementPct: number;
}

function addMonths(year: number, monthIdx0: number, offset: number): { period: string; label: string } {
  const total = year * 12 + monthIdx0 + offset;
  const y = Math.floor(total / 12);
  const m = total % 12;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    period: `${y}-${String(m + 1).padStart(2, '0')}`,
    label: `${names[m]} ${String(y).slice(2)}`,
  };
}

/**
 * Deterministic 36-month global e-commerce logistics emissions series (tonnes CO2e)
 * reflecting seasonal Q4 surges, lunar-new-year dips, and 2025 decarbonization drift.
 */
export const HISTORICAL_EMISSIONS: MonthlyEmissionPoint[] = (() => {
  const seasonal = [0.89, 0.84, 0.94, 0.96, 0.98, 1.01, 1.03, 1.06, 1.08, 1.15, 1.24, 1.18];
  const residualPattern = [
    14, -22, 8, -11, 19, -15, 28, -9, 12, 24, 16, -8,
    -14, 11, -18, 22, -7, 15, -10, 31, -6, 18, 9, -13,
    -9, -16, 7, 13, -12, 6, 19, -14, 8, -5, 11, -10,
  ];
  const points: MonthlyEmissionPoint[] = [];
  for (let i = 0; i < 36; i++) {
    const m = i % 12;
    const { period, label } = addMonths(2024, 0, i);
    // Gradual efficiency improvement + slight regime shift after month 18
    const baseLevel = 1480 - i * 4.2 + (i >= 18 ? (i - 18) * 1.4 : 0);
    // Subtle regime spike in late 2024 (freight corridor detour)
    const detourShock = i >= 10 && i <= 14 ? 58 : 0;
    const actual = Math.round(baseLevel * seasonal[m] + detourShock + residualPattern[i]);
    const volumeIndex = Math.round((100 + i * 0.9) * seasonal[m]);
    points.push({ period, label, actualTonnes: actual, volumeIndex });
  }
  return points;
})();

/** Additive Damped Holt-Winters ETS(A, Ad, A) fit & multi-step forecast */
export function fitHoltWintersDamped(
  values: number[],
  horizon: number,
  seasonLength = 12,
  alpha = 0.42,
  beta = 0.14,
  gamma = 0.28,
  phi = 0.88
): { fitted: number[]; forecast: number[]; residualStd: number } {
  const n = values.length;
  const s = seasonLength;
  const firstSeasonMean =
    values.slice(0, s).reduce((a, b) => a + b, 0) / s;
  const secondSeasonMean =
    n >= 2 * s
      ? values.slice(s, 2 * s).reduce((a, b) => a + b, 0) / s
      : firstSeasonMean;

  let level = firstSeasonMean;
  let trend = (secondSeasonMean - firstSeasonMean) / s;
  const seasonals = values.slice(0, s).map((v) => v - firstSeasonMean);

  const fitted: number[] = [];
  const residuals: number[] = [];

  for (let t = 0; t < n; t++) {
    const seasonIdx = t % s;
    const yHat = level + phi * trend + seasonals[seasonIdx];
    fitted.push(yHat);
    if (t >= s) {
      residuals.push(values[t] - yHat);
    }
    const prevLevel = level;
    level =
      alpha * (values[t] - seasonals[seasonIdx]) +
      (1 - alpha) * (prevLevel + phi * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * trend;
    seasonals[seasonIdx] =
      gamma * (values[t] - level) + (1 - gamma) * seasonals[seasonIdx];
  }

  const forecast: number[] = [];
  let phiSum = 0;
  for (let h = 1; h <= horizon; h++) {
    phiSum += phi ** h;
    const seasonIdx = (n + h - 1) % s;
    forecast.push(level + phiSum * trend + seasonals[seasonIdx]);
  }

  const resVar =
    residuals.length > 1
      ? residuals.reduce((acc, r) => acc + r ** 2, 0) / (residuals.length - 1)
      : 1600;

  return { fitted, forecast, residualStd: Math.sqrt(resVar) };
}

/** Prophet-style additive baseline: linear trend + 2-harmonic Fourier seasonality */
export function fitFourierBaseline(
  values: number[],
  horizon: number,
  seasonLength = 12
): { fitted: number[]; forecast: number[] } {
  const n = values.length;
  // Build design matrix [1, t, sin(w1*t), cos(w1*t), sin(w2*t), cos(w2*t)]
  const omega = (2 * Math.PI) / seasonLength;
  const features = (t: number) => [
    1,
    t,
    Math.sin(omega * t),
    Math.cos(omega * t),
    Math.sin(2 * omega * t),
    Math.cos(2 * omega * t),
  ];

  const p = 6;
  // Normal equations (X^T X) beta = X^T y with slight ridge penalty
  const XtX = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const Xty = new Array<number>(p).fill(0);

  for (let t = 0; t < n; t++) {
    const x = features(t);
    for (let i = 0; i < p; i++) {
      Xty[i] += x[i] * values[t];
      for (let j = 0; j < p; j++) XtX[i][j] += x[i] * x[j];
    }
  }
  for (let i = 1; i < p; i++) XtX[i][i] += 1e-4;

  const beta = solveLinearSystem(XtX, Xty);

  const evalAt = (t: number) =>
    features(t).reduce((sum, f, i) => sum + f * beta[i], 0);

  const fitted = Array.from({ length: n }, (_, t) => evalAt(t));
  const forecast = Array.from({ length: horizon }, (_, h) => evalAt(n + h));
  return { fitted, forecast };
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
    }
    [M[i], M[maxRow]] = [M[maxRow], M[i]];
    const pivot = M[i][i] || 1e-12;
    for (let j = i; j <= n; j++) M[i][j] /= pivot;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const factor = M[k][i];
      for (let j = i; j <= n; j++) M[k][j] -= factor * M[i][j];
    }
  }
  return M.map((row) => row[n]);
}

export function computeErrorMetrics(
  actual: number[],
  predicted: number[],
  trainSeries: number[],
  seasonLength = 12
): BacktestMetrics {
  const h = actual.length;
  let absSum = 0;
  let sqSum = 0;
  let smapeSum = 0;

  for (let i = 0; i < h; i++) {
    const err = Math.abs(actual[i] - predicted[i]);
    absSum += err;
    sqSum += err ** 2;
    const denom = (Math.abs(actual[i]) + Math.abs(predicted[i])) / 2;
    smapeSum += denom > 0 ? err / denom : 0;
  }

  // Seasonal naive denominator for MASE (Hyndman & Koehler, 2006)
  let naiveDiffSum = 0;
  let naiveCount = 0;
  for (let t = seasonLength; t < trainSeries.length; t++) {
    naiveDiffSum += Math.abs(trainSeries[t] - trainSeries[t - seasonLength]);
    naiveCount++;
  }
  const naiveMae = naiveCount > 0 ? naiveDiffSum / naiveCount : 1;

  const mae = absSum / h;
  return {
    mae: Math.round(mae * 10) / 10,
    rmse: Math.round(Math.sqrt(sqSum / h) * 10) / 10,
    smape: Math.round((smapeSum / h) * 1000) / 10,
    mase: Math.round((mae / (naiveMae || 1)) * 100) / 100,
  };
}

/**
 * Run 6-month holdout backtest + 12-month forward forecast with abatement scenario.
 */
export function runEmissionsForecast(
  history: MonthlyEmissionPoint[],
  scenario: ForecastScenario,
  horizonMonths = 12
): ForecastResult {
  const values = history.map((d) => d.actualTonnes);
  const holdout = 6;
  const train = values.slice(0, values.length - holdout);
  const test = values.slice(values.length - holdout);

  const etsBacktest = fitHoltWintersDamped(train, holdout);
  const prophetBacktest = fitFourierBaseline(train, holdout);

  const etsMetrics = computeErrorMetrics(test, etsBacktest.forecast, train);
  const prophetMetrics = computeErrorMetrics(test, prophetBacktest.forecast, train);

  // Refit on full series for forward 12-month projection
  const etsFull = fitHoltWintersDamped(values, horizonMonths);
  const prophetFull = fitFourierBaseline(values, horizonMonths);

  const series: ForecastOutputPoint[] = [];

  for (let i = 0; i < history.length; i++) {
    const isTestWindow = i >= history.length - holdout;
    const testIdx = i - (history.length - holdout);
    series.push({
      period: history[i].period,
      label: history[i].label,
      actualTonnes: history[i].actualTonnes,
      etsForecast: isTestWindow
        ? Math.round(etsBacktest.forecast[testIdx])
        : null,
      etsLower80: null,
      etsUpper80: null,
      prophetBaseline: isTestWindow
        ? Math.round(prophetBacktest.forecast[testIdx])
        : null,
      scenarioAdjusted: null,
      isForecast: false,
    });
  }

  // Scenario multiplicative abatement factor
  const volumeMult = 1 + scenario.volumeGrowthPct / 100;
  // Assume ~28% of baseline logistics CO2e comes from air freight; modal shift saves ~85% of that share
  const modalSavings = 0.28 * 0.85 * (scenario.modalShiftPct / 100);
  // Clean fuel (SAF/HVO/Bio-methanol) delivers ~65% lifecycle WTW reduction on adopted portion
  const fuelSavings = 0.65 * (scenario.cleanFuelPct / 100);
  const combinedFactor = Math.max(0.25, volumeMult * (1 - modalSavings) * (1 - fuelSavings));

  let projectedAnnualBaseline = 0;
  let projectedAnnualScenario = 0;

  for (let h = 0; h < horizonMonths; h++) {
    const { period, label } = addMonths(2027, 0, h);
    const baselineVal = Math.max(100, Math.round(etsFull.forecast[h]));
    const propVal = Math.max(100, Math.round(prophetFull.forecast[h]));
    // 80% interval widens as sqrt(h+1)
    const halfWidth = Math.round(1.28 * etsFull.residualStd * Math.sqrt(1 + h * 0.22));
    // Smooth phase-in of decarbonization interventions over 12 months
    const ramp = (h + 1) / horizonMonths;
    const monthFactor = 1 + (combinedFactor - 1) * (0.45 + 0.55 * ramp);
    const scenarioVal = Math.max(100, Math.round(baselineVal * monthFactor));

    projectedAnnualBaseline += baselineVal;
    projectedAnnualScenario += scenarioVal;

    series.push({
      period,
      label,
      actualTonnes: null,
      etsForecast: baselineVal,
      etsLower80: Math.max(0, baselineVal - halfWidth),
      etsUpper80: baselineVal + halfWidth,
      prophetBaseline: propVal,
      scenarioAdjusted: scenarioVal,
      isForecast: true,
    });
  }

  const annualAbatementTonnes = projectedAnnualBaseline - projectedAnnualScenario;
  const annualAbatementPct =
    projectedAnnualBaseline > 0
      ? Math.round((annualAbatementTonnes / projectedAnnualBaseline) * 1000) / 10
      : 0;

  return {
    series,
    etsMetrics,
    prophetMetrics,
    projectedAnnualBaseline,
    projectedAnnualScenario,
    annualAbatementTonnes,
    annualAbatementPct,
  };
}
