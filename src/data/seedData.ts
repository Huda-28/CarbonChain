import { SupplierRecord } from '../lib/supplierEngine';
import { TransportMode } from '../lib/carbonEngine';

export interface PortLocation {
  id: string;
  name: string;
  country: string;
  coords: [number, number]; // [lon, lat] for d3-geo
  region: 'APAC' | 'EMEA' | 'AMERICAS';
}

export interface ShippingRouteRecord {
  id: string;
  name: string;
  originId: string;
  destinationId: string;
  mode: TransportMode;
  fuelId: string;
  annualVolumeTonnes: number;
  distanceKm: number;
  intensityGPerTkm: number;
  annualTonnesCo2e: number;
  hotspotLevel: 'Low' | 'Moderate' | 'Critical';
  note: string;
}

export const GLOBAL_PORTS: PortLocation[] = [
  { id: 'SHA', name: 'Shanghai', country: 'China', coords: [121.47, 31.23], region: 'APAC' },
  { id: 'SGP', name: 'Singapore', country: 'Singapore', coords: [103.82, 1.35], region: 'APAC' },
  { id: 'BUS', name: 'Busan', country: 'South Korea', coords: [129.04, 35.18], region: 'APAC' },
  { id: 'TYO', name: 'Tokyo', country: 'Japan', coords: [139.69, 35.68], region: 'APAC' },
  { id: 'BOM', name: 'Nhava Sheva (Mumbai)', country: 'India', coords: [72.95, 18.95], region: 'APAC' },
  { id: 'DXB', name: 'Jebel Ali (Dubai)', country: 'UAE', coords: [55.03, 24.99], region: 'EMEA' },
  { id: 'PSD', name: 'Port Said (Suez)', country: 'Egypt', coords: [32.3, 31.26], region: 'EMEA' },
  { id: 'ALY', name: 'Alexandria', country: 'Egypt', coords: [29.92, 31.2], region: 'EMEA' },
  { id: 'RTM', name: 'Rotterdam', country: 'Netherlands', coords: [4.48, 51.92], region: 'EMEA' },
  { id: 'HAM', name: 'Hamburg', country: 'Germany', coords: [9.99, 53.55], region: 'EMEA' },
  { id: 'LON', name: 'London Heathrow', country: 'UK', coords: [-0.45, 51.47], region: 'EMEA' },
  { id: 'LAX', name: 'Los Angeles', country: 'USA', coords: [-118.24, 33.74], region: 'AMERICAS' },
  { id: 'NYC', name: 'New York / Newark', country: 'USA', coords: [-74.15, 40.68], region: 'AMERICAS' },
  { id: 'SSZ', name: 'Santos', country: 'Brazil', coords: [-46.33, -23.96], region: 'AMERICAS' },
];

export const SHIPPING_CORRIDORS: ShippingRouteRecord[] = [
  {
    id: 'RT-01',
    name: 'Shanghai → Rotterdam (Maritime)',
    originId: 'SHA',
    destinationId: 'RTM',
    mode: 'sea',
    fuelId: 'vlsfo',
    annualVolumeTonnes: 14800,
    distanceKm: 19450,
    intensityGPerTkm: 16.4,
    annualTonnesCo2e: 4721,
    hotspotLevel: 'Moderate',
    note: 'Core Asia–Europe container lane transiting Suez / Port Said corridor.',
  },
  {
    id: 'RT-02',
    name: 'Shanghai → Los Angeles (Air Express)',
    originId: 'SHA',
    destinationId: 'LAX',
    mode: 'air',
    fuelId: 'jet_a1',
    annualVolumeTonnes: 620,
    distanceKm: 10460,
    intensityGPerTkm: 602,
    annualTonnesCo2e: 3904,
    hotspotLevel: 'Critical',
    note: 'Disproportionately high emissions: 4% of cargo mass drives 22% of total Scope 3 freight footprint.',
  },
  {
    id: 'RT-03',
    name: 'Dubai → London (Air Freight)',
    originId: 'DXB',
    destinationId: 'LON',
    mode: 'air',
    fuelId: 'jet_a1',
    annualVolumeTonnes: 410,
    distanceKm: 5500,
    intensityGPerTkm: 615,
    annualTonnesCo2e: 1387,
    hotspotLevel: 'Critical',
    note: 'Priority candidate for 30% SAF blend book-and-claim or sea-air consolidation.',
  },
  {
    id: 'RT-04',
    name: 'Alexandria → Rotterdam (Short-Sea)',
    originId: 'ALY',
    destinationId: 'RTM',
    mode: 'sea',
    fuelId: 'lng_sea',
    annualVolumeTonnes: 8900,
    distanceKm: 3650,
    intensityGPerTkm: 14.5,
    annualTonnesCo2e: 471,
    hotspotLevel: 'Low',
    note: 'LNG dual-fuel Mediterranean feeder service with high vessel utilization (78%).',
  },
  {
    id: 'RT-05',
    name: 'Singapore → Hamburg (Maritime)',
    originId: 'SGP',
    destinationId: 'HAM',
    mode: 'sea',
    fuelId: 'bio_methanol',
    annualVolumeTonnes: 6400,
    distanceKm: 15800,
    intensityGPerTkm: 5.1,
    annualTonnesCo2e: 516,
    hotspotLevel: 'Low',
    note: 'Green bio-methanol pilot corridor demonstrating 69% WTW intensity reduction.',
  },
  {
    id: 'RT-06',
    name: 'Busan → New York (Trans-Pacific + Panama)',
    originId: 'BUS',
    destinationId: 'NYC',
    mode: 'sea',
    fuelId: 'vlsfo',
    annualVolumeTonnes: 7300,
    distanceKm: 18900,
    intensityGPerTkm: 17.2,
    annualTonnesCo2e: 2373,
    hotspotLevel: 'Moderate',
    note: 'Long-haul eastbound container rotation affected by seasonal Panama draft limits.',
  },
  {
    id: 'RT-07',
    name: 'Rotterdam → Hamburg (Electric Rail)',
    originId: 'RTM',
    destinationId: 'HAM',
    mode: 'rail',
    fuelId: 'rail_electric_green',
    annualVolumeTonnes: 11200,
    distanceKm: 495,
    intensityGPerTkm: 2.6,
    annualTonnesCo2e: 14,
    hotspotLevel: 'Low',
    note: '100% renewable traction inland feeder replacing diesel drayage.',
  },
  {
    id: 'RT-08',
    name: 'Mumbai → Dubai (Sea Feeder)',
    originId: 'BOM',
    destinationId: 'DXB',
    mode: 'sea',
    fuelId: 'vlsfo',
    annualVolumeTonnes: 9500,
    distanceKm: 1930,
    intensityGPerTkm: 18.9,
    annualTonnesCo2e: 347,
    hotspotLevel: 'Low',
    note: 'Regional Arabian Sea feeder with moderate empty-container repositioning.',
  },
  {
    id: 'RT-09',
    name: 'Tokyo → Los Angeles (Air Priority)',
    originId: 'TYO',
    destinationId: 'LAX',
    mode: 'air',
    fuelId: 'saf_30',
    annualVolumeTonnes: 340,
    distanceKm: 8820,
    intensityGPerTkm: 440,
    annualTonnesCo2e: 1320,
    hotspotLevel: 'Critical',
    note: '30% SAF blend cuts ~27% WTW CO2e vs. conventional Jet-A1 but remains a carbon hotspot.',
  },
  {
    id: 'RT-10',
    name: 'Santos → Rotterdam (Cold-Chain Sea)',
    originId: 'SSZ',
    destinationId: 'RTM',
    mode: 'sea',
    fuelId: 'vlsfo',
    annualVolumeTonnes: 5200,
    distanceKm: 9850,
    intensityGPerTkm: 21.8,
    annualTonnesCo2e: 1117,
    hotspotLevel: 'Moderate',
    note: 'Reefer container lane with +18% cold-chain electricity overhead.',
  },
  {
    id: 'RT-11',
    name: 'New York → London (Trans-Atlantic Air)',
    originId: 'NYC',
    destinationId: 'LON',
    mode: 'air',
    fuelId: 'jet_a1',
    annualVolumeTonnes: 390,
    distanceKm: 5540,
    intensityGPerTkm: 608,
    annualTonnesCo2e: 1314,
    hotspotLevel: 'Critical',
    note: 'High-frequency express electronics replenishment lane.',
  },
  {
    id: 'RT-12',
    name: 'Port Said → Hamburg (Road Freight)',
    originId: 'PSD',
    destinationId: 'HAM',
    mode: 'road',
    fuelId: 'diesel_b7',
    annualVolumeTonnes: 1950,
    distanceKm: 3420,
    intensityGPerTkm: 93.4,
    annualTonnesCo2e: 623,
    hotspotLevel: 'Moderate',
    note: 'Urgent landbridge shipments; strong candidate for intermodal rail shift.',
  },
];

/**
 * 14 realistic global suppliers — includes a deliberate extreme water-intensity
 * outlier (SUP-11) and balanced trade-off suppliers so Entropy-Weighted TOPSIS vs
 * KMeans Clustering differences are scientifically transparent and verifiable.
 */
export const SUPPLIERS_SEED: SupplierRecord[] = [
  { id: 'SUP-01', name: 'NordicPack AB', region: 'Sweden', category: 'Packaging', carbonIntensity: 142, recyclingRate: 92, waterIntensity: 11.4, renewableShare: 94, assuranceScore: 93, annualSpendUsdM: 18.4, hasSbti: true },
  { id: 'SUP-02', name: 'Helvetia Precision AG', region: 'Switzerland', category: 'Components', carbonIntensity: 185, recyclingRate: 84, waterIntensity: 14.2, renewableShare: 88, assuranceScore: 90, annualSpendUsdM: 24.1, hasSbti: true },
  { id: 'SUP-03', name: 'RheinFiber GmbH', region: 'Germany', category: 'Packaging', carbonIntensity: 205, recyclingRate: 88, waterIntensity: 18.6, renewableShare: 76, assuranceScore: 85, annualSpendUsdM: 15.6, hasSbti: true },
  { id: 'SUP-04', name: 'NileTex Industries', region: 'Egypt', category: 'Textiles', carbonIntensity: 318, recyclingRate: 64, waterIntensity: 41.2, renewableShare: 52, assuranceScore: 71, annualSpendUsdM: 12.8, hasSbti: false },
  { id: 'SUP-05', name: 'Kyushu EcoAlloy', region: 'Japan', category: 'Metals', carbonIntensity: 295, recyclingRate: 78, waterIntensity: 22.8, renewableShare: 63, assuranceScore: 82, annualSpendUsdM: 31.2, hasSbti: true },
  { id: 'SUP-06', name: 'Atlas Logistics Co.', region: 'Morocco', category: 'Freight', carbonIntensity: 412, recyclingRate: 48, waterIntensity: 19.5, renewableShare: 46, assuranceScore: 62, annualSpendUsdM: 9.7, hasSbti: false },
  { id: 'SUP-07', name: 'IberiaSolar Polymers', region: 'Spain', category: 'Plastics', carbonIntensity: 268, recyclingRate: 74, waterIntensity: 20.1, renewableShare: 81, assuranceScore: 79, annualSpendUsdM: 14.2, hasSbti: true },
  { id: 'SUP-08', name: 'PacificRim Assemblies', region: 'Vietnam', category: 'Electronics', carbonIntensity: 520, recyclingRate: 41, waterIntensity: 36.4, renewableShare: 31, assuranceScore: 49, annualSpendUsdM: 27.5, hasSbti: false },
  { id: 'SUP-09', name: 'Deccan Foundry Ltd.', region: 'India', category: 'Metals', carbonIntensity: 690, recyclingRate: 36, waterIntensity: 49.0, renewableShare: 24, assuranceScore: 38, annualSpendUsdM: 19.0, hasSbti: false },
  { id: 'SUP-10', name: 'Anatolia Carton', region: 'Turkey', category: 'Packaging', carbonIntensity: 334, recyclingRate: 72, waterIntensity: 29.8, renewableShare: 44, assuranceScore: 65, annualSpendUsdM: 11.1, hasSbti: false },
  { id: 'SUP-11', name: 'Yangtze Dyeing Works', region: 'China', category: 'Textiles', carbonIntensity: 465, recyclingRate: 51, waterIntensity: 148.5, renewableShare: 28, assuranceScore: 44, annualSpendUsdM: 22.3, hasSbti: false },
  { id: 'SUP-12', name: 'GreatLakes Molding', region: 'USA', category: 'Plastics', carbonIntensity: 388, recyclingRate: 58, waterIntensity: 26.3, renewableShare: 54, assuranceScore: 73, annualSpendUsdM: 16.9, hasSbti: true },
  { id: 'SUP-13', name: 'GulfPet Chemicals', region: 'UAE', category: 'Chemicals', carbonIntensity: 780, recyclingRate: 22, waterIntensity: 58.2, renewableShare: 18, assuranceScore: 41, annualSpendUsdM: 29.4, hasSbti: false },
  { id: 'SUP-14', name: 'BalticTimber Co-op', region: 'Finland', category: 'Packaging', carbonIntensity: 158, recyclingRate: 86, waterIntensity: 15.1, renewableShare: 91, assuranceScore: 88, annualSpendUsdM: 10.5, hasSbti: true },
];

export interface SavedShipmentLog {
  id: string;
  date: string;
  routeLabel: string;
  mode: TransportMode;
  fuelLabel: string;
  weightKg: number;
  distanceKm: number;
  totalKgCo2e: number;
  uncertaintyPct: number;
}

export const INITIAL_SHIPMENT_LOGS: SavedShipmentLog[] = [
  {
    id: 'SHP-2401',
    date: '2026-12-18',
    routeLabel: 'Shanghai → Rotterdam',
    mode: 'sea',
    fuelLabel: 'VLSFO (Low-Sulfur Fuel Oil)',
    weightKg: 18500,
    distanceKm: 19450,
    totalKgCo2e: 6208.4,
    uncertaintyPct: 16,
  },
  {
    id: 'SHP-2402',
    date: '2026-12-19',
    routeLabel: 'Dubai → London Heathrow',
    mode: 'air',
    fuelLabel: 'Conventional Jet-A1',
    weightKg: 420,
    distanceKm: 5500,
    totalKgCo2e: 2385.1,
    uncertaintyPct: 16,
  },
  {
    id: 'SHP-2403',
    date: '2026-12-20',
    routeLabel: 'Rotterdam → Hamburg',
    mode: 'rail',
    fuelLabel: 'Electric Rail (100% Renewables)',
    weightKg: 12000,
    distanceKm: 495,
    totalKgCo2e: 19.6,
    uncertaintyPct: 7,
  },
];

export interface SampleEsgExcerpt {
  id: string;
  label: string;
  companyLabel: string;
  tag: string;
  text: string;
}

/** Illustrative excerpts demonstrating diverse disclosure quality levels (not attributed to real companies). */
export const SAMPLE_ESG_EXCERPTS: SampleEsgExcerpt[] = [
  {
    id: 'vague',
    label: 'Vague Marketing Copy',
    companyLabel: 'Illustrative Apparel Retailer (Demo)',
    tag: 'High Greenwashing Risk',
    text: `At AuraGoods, we deeply care about Mother Earth and strive every day to make our planet greener for future generations. Our eco-conscious supply chain puts sustainability at the heart of everything we do, embracing green innovation across our global logistics network. In the coming years, we aspire to transition toward cleaner, carbon-friendly shipping options and dramatically minimize our environmental footprint while continuing to grow rapidly. Every box we deliver represents our unwavering passion for a net-positive tomorrow.`,
  },
  {
    id: 'cherry',
    label: 'Cherry-Picked Scope Omission',
    companyLabel: 'Illustrative Electronics Brand (Demo)',
    tag: 'Moderate Risk / Scope 3 Omitted',
    text: `2025 Sustainability Highlights: We achieved a 42% reduction in Scope 1 and Scope 2 operational electricity emissions at our corporate headquarters compared to our 2021 baseline, reaching 100% LED lighting and eliminating single-use cups in office cafeterias. Our total global emissions decreased substantially this year through our new recyclable mailer initiative (saving 18 tonnes of plastic). Note: Scope 3 Category 4 & 9 upstream/downstream transport emissions, product manufacturing in East Asia, and air-freight volumes are currently excluded from our reporting boundary and will be evaluated after 2028.`,
  },
  {
    id: 'verified',
    label: 'Third-Party Assured Disclosure',
    companyLabel: 'Illustrative Industrial Shipper (Demo)',
    tag: 'Low Risk / Quantitative & Assured',
    text: `FY 2025 Verified GHG Statement (assured under ISO 14064-3, limited assurance by independent auditor): Absolute Scope 1 emissions fell from 14,200 tCO2e (2022 baseline) to 11,076 tCO2e in FY 2025 (-22.0%). Market-based Scope 2 electricity emissions reached 1,840 tCO2e (-54.2% vs. 2022), backed by 78% certified renewable PPAs. Scope 3 Category 4 upstream transportation and distribution totaled 48,310 tCO2e calculated under ISO 14083 / GLEC Framework v3.0 (Well-to-Wheel boundary, 62% primary carrier telematics data). Industrial water withdrawal waste decreased by 19.4% per unit of output (from 2.42 m3 to 1.95 m3) against a 2023 baseline. Near-term targets validated by SBTi in March 2024: -42% Scope 1+2 and -25% Scope 3 freight intensity by 2030.`,
  },
];
