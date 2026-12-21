import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HISTORICAL_EMISSIONS,
  runEmissionsForecast,
} from './forecastEngine';

test('Forecast produces 36 historical + 12 forward points with valid intervals', () => {
  const out = runEmissionsForecast(HISTORICAL_EMISSIONS, {
    volumeGrowthPct: 4,
    modalShiftPct: 25,
    cleanFuelPct: 15,
  });
  assert.equal(out.series.length, 48);
  const forecastPoints = out.series.filter((p) => p.isForecast);
  assert.equal(forecastPoints.length, 12);
  forecastPoints.forEach((p) => {
    assert.ok(p.etsForecast !== null && p.etsLower80 !== null && p.etsUpper80 !== null);
    assert.ok((p.etsLower80 as number) <= (p.etsForecast as number));
    assert.ok((p.etsUpper80 as number) >= (p.etsForecast as number));
  });
});

test('Modal shift & clean fuel abatement lowers projected annual emissions vs baseline', () => {
  const baselineOnly = runEmissionsForecast(HISTORICAL_EMISSIONS, {
    volumeGrowthPct: 0,
    modalShiftPct: 0,
    cleanFuelPct: 0,
  });
  const decarbonized = runEmissionsForecast(HISTORICAL_EMISSIONS, {
    volumeGrowthPct: 0,
    modalShiftPct: 40,
    cleanFuelPct: 30,
  });
  assert.ok(decarbonized.projectedAnnualScenario < baselineOnly.projectedAnnualBaseline);
  assert.ok(decarbonized.annualAbatementTonnes > 0);
});

test('Holdout backtest computes positive finite error metrics for both models', () => {
  const out = runEmissionsForecast(HISTORICAL_EMISSIONS, {
    volumeGrowthPct: 0,
    modalShiftPct: 0,
    cleanFuelPct: 0,
  });
  assert.ok(out.etsMetrics.mae > 0 && Number.isFinite(out.etsMetrics.mae));
  assert.ok(out.etsMetrics.mase > 0 && Number.isFinite(out.etsMetrics.mase));
  assert.ok(out.prophetMetrics.rmse > 0 && Number.isFinite(out.prophetMetrics.rmse));
});
