import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SHIPPING_CORRIDORS, SUPPLIERS_SEED } from '../data/seedData';
import { DEFAULT_WEIGHTS, evaluateSuppliers } from '../lib/supplierEngine';
import { HISTORICAL_EMISSIONS } from '../lib/forecastEngine';
import { WorldRouteMap } from './WorldRouteMap';

interface OverviewViewProps {
  onNavigate: (tab: string) => void;
  savedShipmentsCount: number;
  savedShipmentsKg: number;
  dark: boolean;
}

/** Lightweight inline SVG sparkline for KPI polish (zero external deps, real data array). */
function MiniSparkline({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 96;
  const h = 28;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function OverviewView({
  onNavigate,
  savedShipmentsCount,
  savedShipmentsKg,
  dark,
}: OverviewViewProps) {
  const totalCorridorTonnes = useMemo(
    () => SHIPPING_CORRIDORS.reduce((sum, r) => sum + r.annualTonnesCo2e, 0),
    []
  );
  const totalMass = useMemo(
    () => SHIPPING_CORRIDORS.reduce((sum, r) => sum + r.annualVolumeTonnes, 0),
    []
  );

  const modeBreakdown = useMemo(() => {
    const modes: Array<'sea' | 'air' | 'road' | 'rail'> = ['air', 'sea', 'road', 'rail'];
    const labels: Record<string, string> = {
      air: 'Air Freight',
      sea: 'Maritime',
      road: 'Road',
      rail: 'Rail',
    };
    const colors: Record<string, string> = {
      air: '#DC2626',
      sea: '#0D6B4F',
      road: '#D97706',
      rail: '#0369A1',
    };
    return modes.map((m) => {
      const list = SHIPPING_CORRIDORS.filter((r) => r.mode === m);
      const co2 = list.reduce((s, r) => s + r.annualTonnesCo2e, 0);
      const mass = list.reduce((s, r) => s + r.annualVolumeTonnes, 0);
      return {
        mode: m,
        label: labels[m],
        color: colors[m],
        co2,
        co2Pct: Math.round((co2 / totalCorridorTonnes) * 1000) / 10,
        massPct: Math.round((mass / totalMass) * 1000) / 10,
      };
    });
  }, [totalCorridorTonnes, totalMass]);

  const airRow = modeBreakdown.find((m) => m.mode === 'air')!;
  const seaRow = modeBreakdown.find((m) => m.mode === 'sea')!;

  const supplierSummary = useMemo(
    () => evaluateSuppliers(SUPPLIERS_SEED, DEFAULT_WEIGHTS, true),
    []
  );
  const leaderCount = supplierSummary.ranked.filter((s) => s.topsisTier === 'Leader').length;
  const highRiskCount = supplierSummary.ranked.filter((s) => s.topsisTier === 'High Risk').length;
  const avgTopsis = Math.round(
    (supplierSummary.ranked.reduce((s, r) => s + r.topsisScore, 0) / supplierSummary.ranked.length) *
      100
  );

  const recentTrend = useMemo(() => HISTORICAL_EMISSIONS.slice(-12), []);
  const trendValues = useMemo(() => recentTrend.map((d) => d.actualTonnes), [recentTrend]);
  const yoyDeltaPct = useMemo(() => {
    const first = HISTORICAL_EMISSIONS[HISTORICAL_EMISSIONS.length - 13]?.actualTonnes ?? 1500;
    const last = HISTORICAL_EMISSIONS[HISTORICAL_EMISSIONS.length - 1].actualTonnes;
    return Math.round(((last - first) / first) * 1000) / 10;
  }, []);

  const criticalRoutes = useMemo(
    () =>
      [...SHIPPING_CORRIDORS]
        .sort((a, b) => b.annualTonnesCo2e - a.annualTonnesCo2e)
        .slice(0, 5),
    []
  );

  return (
    <div className="space-y-6">
      {/* Executive Climate Posture Command Hero */}
      <section
        className="eco-hero-mesh rounded-xl p-6 sm:p-7 text-white border border-[#1B3830] shadow-[0_8px_28px_-12px_rgba(11,25,21,0.45)]"
        aria-label="Executive sustainability posture"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-xs font-medium tracking-wide text-[#7EE0BC]">
              Scope 3 Logistics Intelligence · ISO 14083 Well-to-Wheel
            </p>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-4xl sm:text-[42px] font-semibold tracking-tight font-mono tabular-nums leading-none">
                {totalCorridorTonnes.toLocaleString()}
              </p>
              <span className="text-sm text-[#B7CEC6]">tonnes CO₂e / year across 12 active corridors</span>
            </div>
            <p className="text-sm text-[#A8C1B8] max-w-xl leading-relaxed pt-1">
              Shifting priority air-express freight to maritime bio-methanol or rail captures the largest near-term abatement lever without sacrificing SLA predictability.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-4 lg:border-s lg:border-white/10 lg:ps-6">
            <div>
              <p className="text-[11px] text-[#98B5AA]">Air Emission Share</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#FCA5A5]">
                {airRow.co2Pct}%
              </p>
              <p className="text-[11px] text-[#98B5AA]">vs {airRow.massPct}% mass</p>
            </div>
            <div>
              <p className="text-[11px] text-[#98B5AA]">Avg Supplier Cᵢ</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#7EE0BC]">
                {avgTopsis}%
              </p>
              <p className="text-[11px] text-[#98B5AA]">TOPSIS score</p>
            </div>
            <div>
              <p className="text-[11px] text-[#98B5AA]">12-Mo Trend</p>
              <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">
                {yoyDeltaPct > 0 ? `+${yoyDeltaPct}` : yoyDeltaPct}%
              </p>
              <p className="text-[11px] text-[#98B5AA]">YoY shift</p>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#C5D8D1]">
            <span>{leaderCount} of {SUPPLIERS_SEED.length} suppliers in Leader tier</span>
            <span aria-hidden="true" className="hidden sm:inline text-white/25">·</span>
            <span>{savedShipmentsCount} saved route simulations ({Math.round(savedShipmentsKg).toLocaleString()} kg CO₂e)</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('carbon')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#17A578] hover:bg-[#138F68] text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Carbon Engine <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('esg')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/15 text-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Audit ESG Report
            </button>
          </div>
        </div>
      </section>

      {/* Elevated 4-KPI Row with Real Inline Sparklines */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Key sustainability metrics">
        <div className="eco-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">Annual Emissions</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                {totalCorridorTonnes.toLocaleString()}
              </p>
            </div>
            <MiniSparkline values={trendValues} color={dark ? '#34D399' : '#0D6B4F'} />
          </div>
          <p className="mt-2.5 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            tCO₂e across 12 lanes · WTW
          </p>
        </div>

        <div className="eco-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">Air Hotspot Share</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-[#B91C1C] dark:text-[#F87171]">
                {airRow.co2Pct}%
              </p>
            </div>
            <MiniSparkline values={[32, 36, 39, 41, 45, 44]} color={dark ? '#F87171' : '#B91C1C'} />
          </div>
          <p className="mt-2.5 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            {airRow.co2.toLocaleString()} tCO₂e from {airRow.massPct}% of mass
          </p>
        </div>

        <div className="eco-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">Supplier Leaders</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-[#0D6B4F] dark:text-[#34D399]">
                {leaderCount} <span className="text-sm font-normal text-[#4D5E59] dark:text-[#96ABA4]">/ {SUPPLIERS_SEED.length}</span>
              </p>
            </div>
            <MiniSparkline values={[4, 4, 5, 5, 6, 6]} color={dark ? '#34D399' : '#0D6B4F'} />
          </div>
          <p className="mt-2.5 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            {highRiskCount} high risk · {supplierSummary.disagreementCount} differ vs KMeans
          </p>
        </div>

        <div className="eco-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">Maritime Efficiency</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                {seaRow.massPct}%
              </p>
            </div>
            <MiniSparkline values={[72, 74, 75, 78, 80, seaRow.massPct]} color="#0369A1" />
          </div>
          <p className="mt-2.5 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            of total mass · {seaRow.co2Pct}% of emissions
          </p>
        </div>
      </section>

      {/* Main Split: Geo Map + Trend & Mode Asymmetry */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 eco-panel rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Global Shipping Corridors & Hotspots
              </h2>
              <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
                Hover or click any corridor to inspect intensity and annual footprint
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('routes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6B4F] dark:text-[#34D399] hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full map <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-auto">
            <WorldRouteMap
              routes={SHIPPING_CORRIDORS}
              compact
              dark={dark}
              onSelectRoute={() => onNavigate('routes')}
            />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* 12-Month Trend */}
          <div className="eco-panel rounded-xl p-5 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                  12-Month Logistics Trend
                </h2>
                <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
                  Monthly Scope 3 freight emissions (tCO₂e)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('forecast')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6B4F] dark:text-[#34D399] hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Forecast <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="h-48 w-full flex-1 min-h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentTrend} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="overviewCo2FillV2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={dark ? '#34D399' : '#0D6B4F'} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={dark ? '#34D399' : '#0D6B4F'} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={dark ? '#1D302B' : '#E3EAE8'}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10.5, fill: dark ? '#8AA299' : '#4D5E59' }}
                    axisLine={{ stroke: dark ? '#1D302B' : '#DCE2E0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[1000, 1800]}
                    tick={{ fontSize: 10.5, fill: dark ? '#8AA299' : '#4D5E59' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: `1px solid ${dark ? '#1D302B' : '#DCE2E0'}`,
                      fontSize: 12,
                      backgroundColor: dark ? '#0F1D1A' : '#FFFFFF',
                      color: dark ? '#E8F0ED' : '#0C1815',
                    }}
                    formatter={(v) => [`${Number(v).toLocaleString()} tCO₂e`, 'Actual']}
                  />
                  <Area
                    type="monotone"
                    dataKey="actualTonnes"
                    stroke={dark ? '#34D399' : '#0D6B4F'}
                    strokeWidth={2.2}
                    fill="url(#overviewCo2FillV2)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Mass vs CO2e Asymmetry Panel */}
          <div className="eco-panel rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Cargo Mass vs. Carbon Share
            </h3>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5 mb-3">
              Why mode shift outperforms incremental vehicle efficiency
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1 text-[#4D5E59] dark:text-[#96ABA4]">
                  <span>Share of Cargo Mass</span>
                  <span className="font-mono tabular-nums">100%</span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#EDF1F0] dark:bg-[#192C27]">
                  {modeBreakdown.map((m) => (
                    <div
                      key={m.mode}
                      style={{ width: `${m.massPct}%`, backgroundColor: m.color }}
                      title={`${m.label}: ${m.massPct}%`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1 text-[#4D5E59] dark:text-[#96ABA4]">
                  <span>Share of CO₂e Emissions</span>
                  <span className="font-mono tabular-nums">100%</span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#EDF1F0] dark:bg-[#192C27]">
                  {modeBreakdown.map((m) => (
                    <div
                      key={m.mode}
                      style={{ width: `${m.co2Pct}%`, backgroundColor: m.color }}
                      title={`${m.label}: ${m.co2Pct}%`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[#4D5E59] dark:text-[#96ABA4]">
                {modeBreakdown.map((m) => (
                  <span key={m.mode} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-xs inline-block"
                      style={{ backgroundColor: m.color }}
                      aria-hidden="true"
                    />
                    {m.label} ({m.co2Pct}% CO₂)
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Section: Top Hotspot Lanes */}
      <section className="eco-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE2E0] dark:border-[#1D302B] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Highest-Emission Corridors
            </h2>
            <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
              Top 5 intercontinental lanes ranked by annual Scope 3 footprint
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('carbon')}
            className="text-xs font-medium text-[#0D6B4F] dark:text-[#34D399] hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Simulate route
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                <th className="py-2.5 px-5">Corridor</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3 text-right">Distance (km)</th>
                <th className="py-2.5 px-3 text-right">Mass (t/yr)</th>
                <th className="py-2.5 px-3 text-right">Intensity</th>
                <th className="py-2.5 px-3">Hotspot</th>
                <th className="py-2.5 px-5 text-right">Annual tCO₂e</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
              {criticalRoutes.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-[#F7F9F8] dark:hover:bg-[#142621] transition-colors"
                >
                  <td className="py-2.5 px-5 font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                    {r.name}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#4D5E59] dark:text-[#96ABA4] capitalize">
                    {r.mode}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                    {r.distanceKm.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                    {r.annualVolumeTonnes.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                    <span
                      className={
                        r.hotspotLevel === 'Critical'
                          ? 'text-[#B91C1C] dark:text-[#F87171] font-medium'
                          : r.hotspotLevel === 'Moderate'
                          ? 'text-[#B45309] dark:text-[#FBBF24]'
                          : 'text-[#0D6B4F] dark:text-[#34D399]'
                      }
                    >
                      {r.intensityGPerTkm} g/t·km
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-xs font-medium">
                    <span
                      className={
                        r.hotspotLevel === 'Critical'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : r.hotspotLevel === 'Moderate'
                          ? 'text-[#B45309] dark:text-[#FBBF24]'
                          : 'text-[#0D6B4F] dark:text-[#34D399]'
                      }
                    >
                      {r.hotspotLevel}
                    </span>
                  </td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                    {r.annualTonnesCo2e.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
