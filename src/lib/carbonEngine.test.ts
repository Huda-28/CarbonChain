import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateShipmentEmissions,
  haversineDistanceKm,
} from './carbonEngine';

test('haversineDistanceKm calculates realistic Shanghai to Rotterdam great circle', () => {
  const dist = haversineDistanceKm(31.23, 121.47, 51.92, 4.48);
  assert.ok(dist > 8500 && dist < 9500, `Expected ~8900 km, got ${dist}`);
});

test('ISO 14083 monotonicity: heavier or farther shipment always produces higher CO2e', () => {
  const base = calculateShipmentEmissions({
    distanceKm: 2000,
    mode: 'road',
    fuelId: 'diesel_b7',
    weightKg: 1000,
    packageType: 'cardboard',
    loadFactorPct: 65,
    isRefrigerated: false,
    includeRadiativeForcing: true,
    dataQuality: 'modeled',
  });
  const heavier = calculateShipmentEmissions({
    distanceKm: 2000,
    mode: 'road',
    fuelId: 'diesel_b7',
    weightKg: 2500,
    packageType: 'cardboard',
    loadFactorPct: 65,
    isRefrigerated: false,
    includeRadiativeForcing: true,
    dataQuality: 'modeled',
  });
  const farther = calculateShipmentEmissions({
    distanceKm: 4000,
    mode: 'road',
    fuelId: 'diesel_b7',
    weightKg: 1000,
    packageType: 'cardboard',
    loadFactorPct: 65,
    isRefrigerated: false,
    includeRadiativeForcing: true,
    dataQuality: 'modeled',
  });

  assert.ok(heavier.totalKgCo2e > base.totalKgCo2e);
  assert.ok(farther.totalKgCo2e > base.totalKgCo2e);
});

test('Air freight emits substantially more than maritime VLSFO on identical corridor', () => {
  const common = {
    distanceKm: 10000,
    weightKg: 1000,
    packageType: 'recycled_cardboard' as const,
    loadFactorPct: 70,
    isRefrigerated: false,
    includeRadiativeForcing: true,
    dataQuality: 'modeled' as const,
  };
  const air = calculateShipmentEmissions({ ...common, mode: 'air', fuelId: 'jet_a1' });
  const sea = calculateShipmentEmissions({ ...common, mode: 'sea', fuelId: 'vlsfo' });

  assert.ok(air.totalKgCo2e > sea.totalKgCo2e * 15, 'Expected air freight >15x maritime');
  assert.ok(air.lowerP10Kg < air.totalKgCo2e && air.upperP90Kg > air.totalKgCo2e);
});

test('Primary telematics tier yields tighter uncertainty interval than default spend proxy', () => {
  const base = {
    distanceKm: 5000,
    mode: 'sea' as const,
    fuelId: 'vlsfo',
    weightKg: 5000,
    packageType: 'cardboard' as const,
    loadFactorPct: 70,
    isRefrigerated: false,
    includeRadiativeForcing: false,
  };
  const primary = calculateShipmentEmissions({ ...base, dataQuality: 'primary' });
  const fallback = calculateShipmentEmissions({ ...base, dataQuality: 'default' });
  const primaryWidth = primary.upperP90Kg - primary.lowerP10Kg;
  const defaultWidth = fallback.upperP90Kg - fallback.lowerP10Kg;
  assert.ok(primaryWidth < defaultWidth);
});
