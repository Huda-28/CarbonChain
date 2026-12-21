import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SUPPLIERS_SEED } from '../data/seedData';
import {
  CriterionWeights,
  DEFAULT_WEIGHTS,
  evaluateSuppliers,
  SupplierTier,
} from '../lib/supplierEngine';

function tierColor(tier: SupplierTier, dark = false): string {
  if (tier === 'Leader') return dark ? '#34D399' : '#0D6B4F';
  if (tier === 'Developing') return dark ? '#FBBF24' : '#B45309';
  return dark ? '#F87171' : '#B91C1C';
}

const WEIGHT_LABELS: Array<{
  key: keyof CriterionWeights;
  label: string;
  direction: 'Cost ↓' | 'Benefit ↑';
}> = [
  { key: 'carbonIntensity', label: 'Carbon Intensity (kg CO₂e/t)', direction: 'Cost ↓' },
  { key: 'recyclingRate', label: 'Recycling Rate (%)', direction: 'Benefit ↑' },
  { key: 'waterIntensity', label: 'Water Intensity (m³/t)', direction: 'Cost ↓' },
  { key: 'renewableShare', label: 'Renewable Energy Share (%)', direction: 'Benefit ↑' },
  { key: 'assuranceScore', label: 'Third-Party Assurance', direction: 'Benefit ↑' },
];

export function SupplierRankingView({ dark }: { dark: boolean }) {
  const [useEntropy, setUseEntropy] = useState(true);
  const [manualWeights, setManualWeights] = useState<CriterionWeights>({ ...DEFAULT_WEIGHTS });
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | SupplierTier>('all');

  const analysis = useMemo(
    () => evaluateSuppliers(SUPPLIERS_SEED, manualWeights, useEntropy),
    [manualWeights, useEntropy]
  );

  const visibleSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analysis.ranked.filter((s) => {
      if (tierFilter !== 'all' && s.topsisTier !== tierFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.region.toLowerCase().includes(q) &&
        !s.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [analysis.ranked, search, tierFilter]);

  const scatterGroups = useMemo(() => {
    const byTier: Record<SupplierTier, typeof analysis.ranked> = {
      Leader: [],
      Developing: [],
      'High Risk': [],
    };
    analysis.ranked.forEach((s) => byTier[s.topsisTier].push(s));
    return byTier;
  }, [analysis.ranked]);

  const leaderPct = Math.round((scatterGroups.Leader.length / SUPPLIERS_SEED.length) * 100);
  const devPct = Math.round((scatterGroups.Developing.length / SUPPLIERS_SEED.length) * 100);
  const riskPct = Math.max(0, 100 - leaderPct - devPct);

  return (
    <div className="space-y-6">
      {/* Top Diagnostic Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="eco-panel rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
              Portfolio Tier Distribution
            </p>
            <p className="mt-1.5 text-lg font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              {scatterGroups.Leader.length} Leaders · {scatterGroups.Developing.length} Developing · {scatterGroups['High Risk'].length} Risk
            </p>
          </div>
          <div className="mt-3 h-2 w-full rounded-full overflow-hidden flex bg-[#EDF1F0] dark:bg-[#192C27]">
            <div style={{ width: `${leaderPct}%` }} className="bg-[#0D6B4F] dark:bg-[#34D399]" />
            <div style={{ width: `${devPct}%` }} className="bg-[#D97706] dark:bg-[#FBBF24]" />
            <div style={{ width: `${riskPct}%` }} className="bg-[#DC2626] dark:bg-[#F87171]" />
          </div>
        </div>

        <div className="eco-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
            TOPSIS vs. KMeans Disagreements
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
            {analysis.disagreementCount}{' '}
            <span className="text-sm font-normal text-[#4D5E59] dark:text-[#96ABA4]">
              of {SUPPLIERS_SEED.length} suppliers
            </span>
          </p>
          <p className="mt-1 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            Naive KMeans shifts tiers due to unweighted outliers
          </p>
        </div>

        <div className="eco-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
            KMeans Silhouette Coefficient
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
            {analysis.silhouetteScore.toFixed(3)}
          </p>
          <p className="mt-1 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            {analysis.outlierIds.length} outlier flagged ({analysis.outlierIds.join(', ')})
          </p>
        </div>
      </section>

      {/* Weights + Scatter Plot Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 eco-panel rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
              Criterion Weights
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#EDF1F0] dark:bg-[#142520] rounded-lg">
              <button
                type="button"
                onClick={() => setUseEntropy(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  useEntropy
                    ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs'
                    : 'text-[#4D5E59] dark:text-[#96ABA4]'
                }`}
              >
                Entropy
              </button>
              <button
                type="button"
                onClick={() => setUseEntropy(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  !useEntropy
                    ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs'
                    : 'text-[#4D5E59] dark:text-[#96ABA4]'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          <div className="space-y-3.5">
            {WEIGHT_LABELS.map(({ key, label, direction }) => {
              const effectivePct = Math.round(analysis.activeWeights[key] * 100);
              return (
                <div key={key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#0C1815] dark:text-[#E8F0ED] font-medium">
                      {label}{' '}
                      <span className="text-[11px] font-normal text-[#4D5E59] dark:text-[#8AA299]">
                        ({direction})
                      </span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#0D6B4F] dark:text-[#34D399]">
                      {effectivePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={label}
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(manualWeights[key] * 100)}
                    onChange={(e) => {
                      setUseEntropy(false);
                      setManualWeights((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value) / 100,
                      }));
                    }}
                    className="w-full eco-slider"
                  />
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] pt-2 border-t border-[#EDF1F0] dark:border-[#192C27] leading-relaxed">
            Dragging any slider switches to Custom mode and normalizes weights to 100% automatically. Supplier{' '}
            <span className="font-mono font-medium text-[#0C1815] dark:text-[#E8F0ED]">SUP-11</span> (148.5 m³/t) distorts KMeans centroids without breaking TOPSIS ordinal order.
          </p>
        </div>

        <div className="lg:col-span-7 eco-panel rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Carbon vs. Water Intensity Matrix
              </h2>
              <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                Bubble size indicates annual spend · Colored by TOPSIS ordinal tier
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-[#0D6B4F] dark:text-[#34D399] font-medium">Leader</span>
              <span className="text-[#B45309] dark:text-[#FBBF24] font-medium">Developing</span>
              <span className="text-[#B91C1C] dark:text-[#F87171] font-medium">High Risk</span>
            </div>
          </div>

          <div className="h-72 lg:flex-1 w-full min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 16, bottom: 18, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#1D302B' : '#E3EAE8'} />
                <XAxis
                  type="number"
                  dataKey="carbonIntensity"
                  name="Carbon"
                  unit=" kg/t"
                  tick={{ fontSize: 11, fill: dark ? '#8AA299' : '#4D5E59' }}
                  label={{
                    value: 'Carbon Intensity (kg CO₂e / t)',
                    position: 'insideBottom',
                    offset: -10,
                    fontSize: 11,
                    fill: dark ? '#8AA299' : '#4D5E59',
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="waterIntensity"
                  name="Water"
                  unit=" m³/t"
                  width={70}
                  tick={{ fontSize: 11, fill: dark ? '#8AA299' : '#4D5E59' }}
                />
                <ZAxis type="number" dataKey="annualSpendUsdM" range={[60, 280]} name="Spend ($M)" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const s = payload[0].payload;
                    return (
                      <div className="bg-white dark:bg-[#0F1D1A] border border-[#DCE2E0] dark:border-[#1D302B] rounded-lg p-3 text-xs shadow-md">
                        <p className="font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                          {s.name} ({s.id})
                        </p>
                        <p className="text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
                          {s.region} · {s.category}
                        </p>
                        <p className="font-mono tabular-nums mt-1.5 text-[#0C1815] dark:text-[#E8F0ED]">
                          TOPSIS: {s.topsisScore.toFixed(3)} (#{s.topsisRank} · {s.topsisTier})
                        </p>
                        <p className="font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                          KMeans: Cluster {s.kmeansCluster} ({s.kmeansLabel})
                        </p>
                      </div>
                    );
                  }}
                />
                <Scatter name="Leader" data={scatterGroups.Leader} fill={dark ? '#34D399' : '#0D6B4F'} fillOpacity={0.85} isAnimationActive={false} />
                <Scatter name="Developing" data={scatterGroups.Developing} fill={dark ? '#FBBF24' : '#B45309'} fillOpacity={0.85} isAnimationActive={false} />
                <Scatter name="High Risk" data={scatterGroups['High Risk']} fill={dark ? '#F87171' : '#B91C1C'} fillOpacity={0.85} isAnimationActive={false} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Supplier Comparison Table with Inline TOPSIS Closeness Bars */}
      <section className="eco-panel rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE2E0] dark:border-[#1D302B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EDF1F0] dark:bg-[#142520] rounded-lg">
            {(['all', 'Leader', 'Developing', 'High Risk'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  tierFilter === tier
                    ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs'
                    : 'text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0C1815] dark:hover:text-white'
                }`}
              >
                {tier === 'all' ? 'All Suppliers' : tier}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by supplier, region, category..."
            aria-label="Filter suppliers"
            className="px-3 py-1.5 text-xs border border-[#DCE2E0] dark:border-[#243B34] rounded-md bg-white dark:bg-[#132420] text-[#0C1815] dark:text-[#E8F0ED] w-64"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                <th className="py-2.5 px-4">#</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3 text-right">CO₂ (kg/t)</th>
                <th className="py-2.5 px-3 text-right">Water (m³/t)</th>
                <th className="py-2.5 px-3 text-right">Recycled</th>
                <th className="py-2.5 px-3 text-right min-w-[140px]">TOPSIS Score (Cᵢ)</th>
                <th className="py-2.5 px-3 text-right">TOPSIS Tier</th>
                <th className="py-2.5 px-4 text-right">KMeans Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
              {visibleSuppliers.map((s) => (
                <tr
                  key={s.id}
                  className={
                    s.tierDisagreement
                      ? 'bg-[#FFFBEB]/60 dark:bg-[#2E2411]/45 hover:bg-[#FEF3C7]/60 dark:hover:bg-[#3A2D15]/50'
                      : 'hover:bg-[#F7F9F8] dark:hover:bg-[#142621]'
                  }
                >
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                    {s.topsisRank}
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                      {s.name}
                      {s.isOutlier && (
                        <span className="ml-2 text-[11px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                          Outlier
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#4D5E59] dark:text-[#96ABA4]">
                      {s.region} · {s.category}
                      {s.hasSbti ? ' · SBTi' : ''}
                    </p>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#0C1815] dark:text-[#E8F0ED]">
                    {s.carbonIntensity}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#0C1815] dark:text-[#E8F0ED]">
                    {s.waterIntensity.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                    {s.recyclingRate}%
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center justify-end gap-2.5">
                      <div className="w-16 h-1.5 rounded-full bg-[#E5EAE8] dark:bg-[#1E332D] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round(s.topsisScore * 100)}%`,
                            backgroundColor: tierColor(s.topsisTier, dark),
                          }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#0C1815] dark:text-[#E8F0ED] w-11 text-right">
                        {s.topsisScore.toFixed(3)}
                      </span>
                    </div>
                  </td>
                  <td
                    className="py-2.5 px-3 text-right text-xs font-semibold whitespace-nowrap"
                    style={{ color: tierColor(s.topsisTier, dark) }}
                  >
                    {s.topsisTier}
                  </td>
                  <td className="py-2.5 px-4 text-right text-xs whitespace-nowrap">
                    <span
                      className={
                        s.tierDisagreement
                          ? 'font-semibold text-[#B45309] dark:text-[#FBBF24]'
                          : 'text-[#4D5E59] dark:text-[#96ABA4]'
                      }
                    >
                      {s.kmeansLabel}
                      {s.tierDisagreement ? ' (diff)' : ''}
                    </span>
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
