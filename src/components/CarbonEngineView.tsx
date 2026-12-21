import { useMemo, useState } from 'react';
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
import { Trash2, Save } from 'lucide-react';
import {
  calculateShipmentEmissions,
  DataQualityTier,
  getFuelsForMode,
  haversineDistanceKm,
  PACKAGE_FACTORS,
  PackageType,
  TransportMode,
} from '../lib/carbonEngine';
import { GLOBAL_PORTS, SavedShipmentLog } from '../data/seedData';

interface CarbonEngineViewProps {
  logs: SavedShipmentLog[];
  onSaveLog: (entry: SavedShipmentLog) => void;
  onDeleteLog: (id: string) => void;
  dark: boolean;
}

const MODE_LABELS: Record<TransportMode, string> = {
  sea: 'Sea Container',
  air: 'Air Freight',
  road: 'Road Truck',
  rail: 'Rail Freight',
};

export function CarbonEngineView({
  logs,
  onSaveLog,
  onDeleteLog,
  dark,
}: CarbonEngineViewProps) {
  const [originId, setOriginId] = useState('SHA');
  const [destId, setDestId] = useState('RTM');
  const [customDistance, setCustomDistance] = useState<string>('');
  const [mode, setMode] = useState<TransportMode>('sea');
  const [fuelId, setFuelId] = useState<string>('vlsfo');
  const [weightKg, setWeightKg] = useState<number>(2500);
  const [packageType, setPackageType] = useState<PackageType>('cardboard');
  const [loadFactorPct, setLoadFactorPct] = useState<number>(70);
  const [isRefrigerated, setIsRefrigerated] = useState<boolean>(false);
  const [includeRfi, setIncludeRfi] = useState<boolean>(true);
  const [dataQuality, setDataQuality] = useState<DataQualityTier>('modeled');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const fuels = useMemo(() => getFuelsForMode(mode), [mode]);

  const handleModeChange = (nextMode: TransportMode) => {
    setMode(nextMode);
    const nextFuels = getFuelsForMode(nextMode);
    setFuelId(nextFuels[0].id);
    setLoadFactorPct(Math.round(nextFuels[0].typicalLoadFactor * 100));
  };

  const greatCircleKm = useMemo(() => {
    const o = GLOBAL_PORTS.find((p) => p.id === originId);
    const d = GLOBAL_PORTS.find((p) => p.id === destId);
    if (!o || !d || originId === destId) return 0;
    return haversineDistanceKm(o.coords[1], o.coords[0], d.coords[1], d.coords[0]);
  }, [originId, destId]);

  const effectiveInputDistance = useMemo(() => {
    if (customDistance.trim() !== '') {
      const parsed = Number(customDistance);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return greatCircleKm || 1000;
  }, [customDistance, greatCircleKm]);

  const result = useMemo(
    () =>
      calculateShipmentEmissions({
        distanceKm: effectiveInputDistance,
        mode,
        fuelId,
        weightKg: Math.max(0, weightKg),
        packageType,
        loadFactorPct,
        isRefrigerated,
        includeRadiativeForcing: includeRfi,
        dataQuality,
      }),
    [
      effectiveInputDistance,
      mode,
      fuelId,
      weightKg,
      packageType,
      loadFactorPct,
      isRefrigerated,
      includeRfi,
      dataQuality,
    ]
  );

  const breakdownData = useMemo(
    () =>
      [
        { name: 'TTW Combustion', value: result.breakdown.ttwKg, color: '#0D6B4F' },
        { name: 'WTT Upstream', value: result.breakdown.wttKg, color: '#1C8A68' },
        { name: 'Aviation RFI', value: result.breakdown.radiativeForcingKg, color: '#B91C1C' },
        { name: 'Load Penalty', value: result.breakdown.loadPenaltyKg, color: '#B45309' },
        { name: 'Cold Chain', value: result.breakdown.coldChainKg, color: '#0369A1' },
        { name: 'Packaging', value: result.breakdown.packagingKg, color: '#64748B' },
      ].filter((d) => Math.abs(d.value) > 0.01),
    [result]
  );

  const handleSave = () => {
    setSavedNotice(null);
    if (effectiveInputDistance <= 0) {
      setErrorMsg('Please select distinct origin/destination ports or enter a valid distance.');
      return;
    }
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      setErrorMsg('Cargo weight must be greater than 0 kg.');
      return;
    }
    setErrorMsg(null);
    const o = GLOBAL_PORTS.find((p) => p.id === originId);
    const d = GLOBAL_PORTS.find((p) => p.id === destId);
    const routeLabel =
      customDistance.trim() !== ''
        ? `Custom (${Math.round(effectiveInputDistance).toLocaleString()} km)`
        : `${o?.name ?? originId} → ${d?.name ?? destId}`;

    onSaveLog({
      id: `SHP-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      routeLabel,
      mode,
      fuelLabel: result.fuelLabel,
      weightKg,
      distanceKm: result.effectiveDistanceKm,
      totalKgCo2e: result.totalKgCo2e,
      uncertaintyPct: result.uncertaintyPct,
    });
    setSavedNotice(`Saved ${routeLabel} (${result.totalKgCo2e.toLocaleString()} kg CO₂e) to log.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Input Form Column */}
        <section className="lg:col-span-5 eco-panel rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Shipment Parameters
            </h2>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
              Monotonic physics model using Well-to-Wheel factors & ISO 14083 detour ratios
            </p>
          </div>

          {/* Transport Mode Segmented Control */}
          <div>
            <label className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1.5">
              Transport Mode
            </label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#EDF1F0] dark:bg-[#142520] rounded-lg">
              {(['sea', 'air', 'road', 'rail'] as TransportMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === m
                      ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs border border-[#DCE2E0] dark:border-transparent'
                      : 'text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0C1815] dark:hover:text-white'
                  }`}
                >
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Route Ports */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="origin-port" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Origin Hub
              </label>
              <select
                id="origin-port"
                value={originId}
                onChange={(e) => {
                  setOriginId(e.target.value);
                  setCustomDistance('');
                }}
                className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              >
                {GLOBAL_PORTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dest-port" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Destination Hub
              </label>
              <select
                id="dest-port"
                value={destId}
                onChange={(e) => {
                  setDestId(e.target.value);
                  setCustomDistance('');
                }}
                className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              >
                {GLOBAL_PORTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Distance & Weight */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="custom-dist" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Distance Override (km)
              </label>
              <input
                id="custom-dist"
                type="number"
                min={1}
                placeholder={String(greatCircleKm || 0)}
                value={customDistance}
                onChange={(e) => setCustomDistance(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              />
              <span className="text-[11px] text-[#4D5E59] dark:text-[#8AA299] mt-0.5 block">
                Great-circle: {greatCircleKm.toLocaleString()} km
              </span>
            </div>
            <div>
              <label htmlFor="cargo-weight" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Cargo Weight (kg)
              </label>
              <input
                id="cargo-weight"
                type="number"
                min={1}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              />
              <span className="text-[11px] text-[#4D5E59] dark:text-[#8AA299] mt-0.5 block">
                {(Math.max(0, weightKg) / 1000).toFixed(2)} metric tonnes
              </span>
            </div>
          </div>

          {/* Fuel Type */}
          <div>
            <label htmlFor="fuel-type" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
              Fuel / Propulsion Type
            </label>
            <select
              id="fuel-type"
              value={fuelId}
              onChange={(e) => setFuelId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
            >
              {fuels.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} — {f.sourceRef}
                </option>
              ))}
            </select>
          </div>

          {/* Packaging & Data Quality */}
          <div className="space-y-3">
            <div>
              <label htmlFor="package-type" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Packaging Type
              </label>
              <select
                id="package-type"
                value={packageType}
                onChange={(e) => setPackageType(e.target.value as PackageType)}
                className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              >
                {Object.values(PACKAGE_FACTORS).map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="data-quality" className="block text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4] mb-1">
                Data Quality Tier
              </label>
              <select
                id="data-quality"
                value={dataQuality}
                onChange={(e) => setDataQuality(e.target.value as DataQualityTier)}
                className="w-full px-3 py-2 text-sm border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED]"
              >
                <option value="primary">Primary Telematics (±7%)</option>
                <option value="modeled">Modeled GLEC v3 (±16%)</option>
                <option value="default">Spend / Default Proxy (±28%)</option>
              </select>
            </div>
          </div>

          {/* Load Factor Slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="load-factor" className="font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                Vehicle / Vessel Load Factor
              </label>
              <span className="font-mono tabular-nums font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                {loadFactorPct}%
              </span>
            </div>
            <input
              id="load-factor"
              type="range"
              min={25}
              max={100}
              step={1}
              value={loadFactorPct}
              onChange={(e) => setLoadFactorPct(Number(e.target.value))}
              className="w-full eco-slider"
            />
            <p className="text-[11px] text-[#4D5E59] dark:text-[#8AA299] mt-1">
              Lower utilization increases allocated emissions per tonne-km (ISO 14083 empty-running scaling).
            </p>
          </div>

          {/* Toggles */}
          <div className="space-y-2 pt-1 border-t border-[#EDF1F0] dark:border-[#192C27]">
            <label className="flex items-center justify-between gap-3 text-sm text-[#0C1815] dark:text-[#E8F0ED] cursor-pointer">
              <span>Cold-Chain / Refrigerated Cargo</span>
              <input
                type="checkbox"
                checked={isRefrigerated}
                onChange={(e) => setIsRefrigerated(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0D6B4F] dark:accent-[#1FB285] cursor-pointer"
              />
            </label>
            {mode === 'air' && (
              <label className="flex items-center justify-between gap-3 text-sm text-[#0C1815] dark:text-[#E8F0ED] cursor-pointer">
                <span>Include Aviation Radiative Forcing (RFI 1.7×)</span>
                <input
                  type="checkbox"
                  checked={includeRfi}
                  onChange={(e) => setIncludeRfi(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0D6B4F] dark:accent-[#1FB285] cursor-pointer"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-md" role="alert">
              {errorMsg}
            </p>
          )}
          {savedNotice && (
            <p className="text-xs text-[#0D6B4F] bg-[#E8F3EE] px-3 py-2 rounded-md">
              {savedNotice}
            </p>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#0D6B4F] hover:bg-[#0A543E] rounded-md transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            Save Shipment to Log
          </button>
        </section>

        {/* Results Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Primary Output Summary — Executive Obsidian-Emerald Result Hero */}
          <section className="eco-hero-mesh rounded-xl p-6 text-white border border-[#1B3830] shadow-[0_8px_24px_-12px_rgba(11,25,21,0.45)]">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-medium text-[#7EE0BC]">
                  Estimated Well-to-Wheel Emissions · {MODE_LABELS[mode]}
                </p>
                <p
                  data-testid="carbon-total-output"
                  className="mt-1.5 text-4xl font-semibold tracking-tight font-mono tabular-nums text-white"
                >
                  {result.totalKgCo2e.toLocaleString()}{' '}
                  <span className="text-base font-normal text-[#A8C1B8]">kg CO₂e</span>
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-[#A8C1B8]">Conformal Interval [P10 – P90]</p>
                <p className="mt-1 text-sm font-mono tabular-nums font-medium text-white">
                  {result.lowerP10Kg.toLocaleString()} – {result.upperP90Kg.toLocaleString()} kg (±{result.uncertaintyPct}%)
                </p>
              </div>
            </div>

            {/* Visual Uncertainty Range Indicator */}
            <div className="mt-4">
              <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 bg-[#1FB285]/45 rounded-full"
                  style={{ left: `${Math.max(4, 50 - result.uncertaintyPct)}%`, right: `${Math.max(4, 50 - result.uncertaintyPct)}%` }}
                />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow" />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-mono tabular-nums text-[#98B5AA]">
                <span>P10: {result.lowerP10Kg.toLocaleString()} kg</span>
                <span>Median Estimate</span>
                <span>P90: {result.upperP90Kg.toLocaleString()} kg</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 mt-4 border-t border-white/10">
              <div>
                <p className="text-xs text-[#98B5AA]">Routed Distance</p>
                <p className="mt-1 text-sm font-mono tabular-nums font-semibold text-white">
                  {result.effectiveDistanceKm.toLocaleString()} km
                </p>
              </div>
              <div>
                <p className="text-xs text-[#98B5AA]">Intensity</p>
                <p className="mt-1 text-sm font-mono tabular-nums font-semibold text-[#7EE0BC]">
                  {result.intensityGPerTkm} g/t·km
                </p>
              </div>
              <div>
                <p className="text-xs text-[#98B5AA]">Car-km Equivalent</p>
                <p className="mt-1 text-sm font-mono tabular-nums font-semibold text-white">
                  {result.carKmEquivalent.toLocaleString()} km
                </p>
              </div>
              <div>
                <p className="text-xs text-[#98B5AA]">Sequestration</p>
                <p className="mt-1 text-sm font-mono tabular-nums font-semibold text-white">
                  {result.treeYearsEquivalent} tree-yrs
                </p>
              </div>
            </div>
          </section>

          {/* Physics-Informed Attribution Breakdown */}
          <section className="eco-panel rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Additive Emission Attribution (kg CO₂e)
            </h3>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5 mb-4">
              Transparent factor breakdown · Source: {result.sourceRef}
            </p>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={breakdownData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#1D302B' : '#E3EAE8'} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: dark ? '#8AA299' : '#4D5E59' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={108}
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
                    formatter={(v) => [`${Number(v).toLocaleString()} kg CO₂e`, 'Contribution']}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    {breakdownData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Lower-Carbon Alternatives */}
          <section className="eco-panel rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE2E0] dark:border-[#1D302B]">
              <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Decarbonization Alternatives (Same Route & Weight)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                    <th className="py-2.5 px-5">Mode / Fuel Option</th>
                    <th className="py-2.5 px-3 text-right">Est. kg CO₂e</th>
                    <th className="py-2.5 px-5 text-right">Difference vs Current</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
                  {result.alternatives.map((alt) => (
                    <tr key={alt.fuelId} className="hover:bg-[#F7F9F8] dark:hover:bg-[#142621]">
                      <td className="py-2.5 px-5 font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                        {MODE_LABELS[alt.mode]} · <span className="font-normal text-[#4D5E59] dark:text-[#96ABA4]">{alt.fuelLabel}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                        {alt.totalKgCo2e.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-5 text-right font-mono tabular-nums text-xs">
                        <span className={alt.deltaKg <= 0 ? 'text-[#0D6B4F] dark:text-[#34D399] font-medium' : 'text-[#B91C1C] dark:text-[#F87171]'}>
                          {alt.deltaKg > 0 ? '+' : ''}
                          {alt.deltaPct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* Saved Shipment Simulation Log */}
      <section className="eco-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE2E0] dark:border-[#1D302B] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Saved Shipment Log ({logs.length})
            </h3>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
              Stored locally in your browser session for audit comparisons
            </p>
          </div>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#4D5E59] dark:text-[#96ABA4]">
            No saved shipments yet. Adjust parameters above and click Save Shipment to Log.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                  <th className="py-2.5 px-5">ID</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">Mode / Fuel</th>
                  <th className="py-2.5 px-3 text-right">Weight (kg)</th>
                  <th className="py-2.5 px-3 text-right">CO₂e (kg)</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F7F9F8] dark:hover:bg-[#142621]">
                    <td className="py-2.5 px-5 font-mono text-xs text-[#4D5E59] dark:text-[#96ABA4]">{row.id}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#4D5E59] dark:text-[#96ABA4]">{row.date}</td>
                    <td className="py-2.5 px-3 font-medium text-[#0C1815] dark:text-[#E8F0ED]">{row.routeLabel}</td>
                    <td className="py-2.5 px-3 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                      {MODE_LABELS[row.mode]} · {row.fuelLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                      {row.weightKg.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                      {row.totalKgCo2e.toLocaleString()} <span className="text-[11px] font-normal text-[#4D5E59] dark:text-[#96ABA4]">±{row.uncertaintyPct}%</span>
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteLog(row.id)}
                        aria-label={`Delete shipment ${row.id}`}
                        className="inline-flex items-center justify-center p-1.5 text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#B91C1C] dark:hover:text-[#F87171] rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
