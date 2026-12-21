import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WEIGHTS,
  computeEntropyWeights,
  evaluateSuppliers,
} from './supplierEngine';
import { SUPPLIERS_SEED } from '../data/seedData';

test('Entropy weights sum to 1.0 and stay non-negative', () => {
  const w = computeEntropyWeights(SUPPLIERS_SEED);
  const sum =
    w.carbonIntensity +
    w.recyclingRate +
    w.waterIntensity +
    w.renewableShare +
    w.assuranceScore;
  assert.ok(Math.abs(sum - 1) < 1e-6, `Expected sum 1.0, got ${sum}`);
  assert.ok(w.carbonIntensity >= 0 && w.waterIntensity >= 0);
});

test('TOPSIS ranks lowest-carbon high-assurance leader above high-carbon emitter', () => {
  const result = evaluateSuppliers(SUPPLIERS_SEED, DEFAULT_WEIGHTS, false);
  assert.equal(result.ranked.length, SUPPLIERS_SEED.length);
  assert.equal(result.ranked[0].id, 'SUP-01', 'NordicPack AB should rank #1');
  const last = result.ranked[result.ranked.length - 1];
  assert.ok(result.ranked[0].topsisScore > last.topsisScore);
  assert.ok(result.outlierIds.includes('SUP-11'), 'Water outlier SUP-11 should be flagged');
});

test('Silhouette coefficient lies within [-1, 1] and ranks are sequential 1..N', () => {
  const result = evaluateSuppliers(SUPPLIERS_SEED, DEFAULT_WEIGHTS, true);
  assert.ok(result.silhouetteScore >= -1 && result.silhouetteScore <= 1);
  result.ranked.forEach((s, idx) => {
    assert.equal(s.topsisRank, idx + 1);
  });
});
