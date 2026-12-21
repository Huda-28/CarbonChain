import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  HISTORICAL_EMISSIONS,
  runEmissionsForecast,
} from '../lib/forecastEngine';

export function ForecastView({ dark }: { dark: boolean }) {
  const [volumeGrowthPct, setVolumeGrowthPct] = useState(4);
  const [modalShiftPct, setModalShiftPct] = useState(25);
  const [cleanFuelPct, setCleanFuelPct] = useState(15);

  const forecast = useMemo(
    () =>
      runEmissionsForecast(HISTORICAL_EMISSIONS, {
        volumeGrowthPct,
        modalShiftPct,
        cleanFuelPct,
      }),
    [volumeGrowthPct, modalShiftPct, cleanFuelPct]
  );

  const chartData = useMemo(
    () =>
      forecast.series.map((p) => ({
        ...p,
        etsBand:
          p.etsLower80 !== null && p.etsUpper80 !== null
            ? [p.etsLower80, p.etsUpper80]
            : null,
      })),
    [forecast.series]
  );

  const etsWinsMae = forecast.etsMetrics.mae <= forecast.prophetMetrics.mae;
  const abatementProgress = Math.min(100, Math.max(0, (forecast.annualAbatementPct / 25) * 100));

  return (
    <div className="space-y-6">
      {/* Projected KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="eco-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
            2027 Baseline (ETS Forecast)
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
            {forecast.projectedAnnualBaseline.toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#4D5E59] dark:text-[#96ABA4]">tCO₂e</span>
          </p>
          <p className="mt-1 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            Unmitigated continuation trajectory
          </p>
        </div>

        <div className="eco-panel rounded-xl p-5">
          <p className="text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
            2027 Scenario Trajectory
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#0D6B4F] dark:text-[#34D399]">
            {forecast.projectedAnnualScenario.toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#4D5E59] dark:text-[#96ABA4]">tCO₂e</span>
          </p>
          <p className="mt-1 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
            With modal shift & renewable fuels
          </p>
        </div>

        <div className="eco-hero-mesh rounded-xl p-5 text-white border border-[#1B3830]">
          <p className="text-xs font-medium text-[#7EE0BC]">Net Projected Abatement</p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums">
            {forecast.annualAbatementTonnes >= 0 ? '−' : '+'}
            {Math.abs(forecast.annualAbatementTonnes).toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#A8C1B8]">
              tCO₂e ({forecast.annualAbatementPct}%)
            </span>
          </p>
          <div className="mt-2.5 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2BD49B]"
              style={{ width: `${abatementProgress}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#98B5AA]">
            Progress vs. 25% SBTi freight reduction benchmark
          </p>
        </div>
      </section>

      {/* Main Forecast Chart + Scenario Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 eco-panel rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Monthly Scope 3 Emissions & 12-Month Forecast
              </h2>
              <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4]">
                Shaded corridor shows 80% empirical residual prediction interval on Damped ETS
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0C1815] dark:bg-[#E8F0ED] inline-block" /> Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0284C7] inline-block" /> Damped ETS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t-2 border-dashed border-[#D97706] inline-block" /> Fourier/Prophet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0D6B4F] dark:bg-[#34D399] inline-block" /> Scenario
              </span>
            </div>
          </div>

          <div className="h-80 lg:flex-1 w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 24, right: 14, left: -6, bottom: 6 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={dark ? '#1D302B' : '#E3EAE8'}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10.5, fill: dark ? '#8AA299' : '#4D5E59' }}
                  interval={4}
                  axisLine={{ stroke: dark ? '#1D302B' : '#DCE2E0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[900, 'auto']}
                  tick={{ fontSize: 11, fill: dark ? '#8AA299' : '#4D5E59' }}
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
                />
                <ReferenceLine
                  x="Jul 26"
                  stroke={dark ? '#4B635B' : '#94A3B8'}
                  strokeDasharray="3 3"
                  label={{ value: 'Holdout Start', position: 'top', fontSize: 10, fill: dark ? '#8AA299' : '#4D5E59' }}
                />
                <ReferenceLine
                  x="Jan 27"
                  stroke={dark ? '#34D399' : '#0D6B4F'}
                  strokeDasharray="3 3"
                  label={{ value: 'Forecast', position: 'top', fontSize: 10, fill: dark ? '#34D399' : '#0D6B4F' }}
                />
                <Area
                  type="monotone"
                  dataKey="etsBand"
                  stroke="none"
                  fill="#0284C7"
                  fillOpacity={dark ? 0.2 : 0.14}
                  name="80% Interval"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="actualTonnes"
                  stroke={dark ? '#E8F0ED' : '#0C1815'}
                  strokeWidth={2.2}
                  dot={false}
                  name="Actual tCO₂e"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="etsForecast"
                  stroke="#0284C7"
                  strokeWidth={2}
                  dot={false}
                  name="Damped ETS"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="prophetBaseline"
                  stroke="#D97706"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  dot={false}
                  name="Fourier / Prophet"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="scenarioAdjusted"
                  stroke={dark ? '#34D399' : '#0D6B4F'}
                  strokeWidth={2.3}
                  dot={false}
                  name="Scenario Adjusted"
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scenario Levers */}
        <aside className="lg:col-span-4 eco-panel rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                Decarbonization Levers
              </h2>
              <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
                Adjust 2027 operational assumptions to project Scope 3 abatement
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="vol-growth" className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                  Annual Volume Growth
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                  {volumeGrowthPct > 0 ? `+${volumeGrowthPct}` : volumeGrowthPct}%
                </span>
              </div>
              <input
                id="vol-growth"
                type="range"
                min={-10}
                max={25}
                value={volumeGrowthPct}
                onChange={(e) => setVolumeGrowthPct(Number(e.target.value))}
                className="w-full eco-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="modal-shift" className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                  Air → Sea / Rail Modal Shift
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#0D6B4F] dark:text-[#34D399]">
                  {modalShiftPct}%
                </span>
              </div>
              <input
                id="modal-shift"
                type="range"
                min={0}
                max={60}
                value={modalShiftPct}
                onChange={(e) => setModalShiftPct(Number(e.target.value))}
                className="w-full eco-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="clean-fuel" className="font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                  SAF / HVO / Bio-Methanol Mix
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#0D6B4F] dark:text-[#34D399]">
                  {cleanFuelPct}%
                </span>
              </div>
              <input
                id="clean-fuel"
                type="range"
                min={0}
                max={50}
                value={cleanFuelPct}
                onChange={(e) => setCleanFuelPct(Number(e.target.value))}
                className="w-full eco-slider"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setVolumeGrowthPct(4);
              setModalShiftPct(25);
              setCleanFuelPct(15);
            }}
            className="w-full py-2 px-3 text-xs font-medium text-[#0C1815] dark:text-[#E8F0ED] border border-[#DCE2E0] dark:border-[#243B34] hover:bg-[#F7F9F8] dark:hover:bg-[#142621] rounded-md transition-colors cursor-pointer"
          >
            Reset Scenario
          </button>
        </aside>
      </section>

      {/* Honest 6-Month Holdout Backtest Table */}
      <section className="eco-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE2E0] dark:border-[#1D302B]">
          <h3 className="text-sm font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
            6-Month Holdout Backtest Benchmark (Jul 2026 – Dec 2026)
          </h3>
          <p className="text-xs text-[#4D5E59] dark:text-[#96ABA4] mt-0.5">
            Evaluating beyond MAE alone per Hyndman & Koehler (2006) — MASE &lt; 1.0 outperforms Seasonal Naive
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                <th className="py-2.5 px-5">Forecasting Model</th>
                <th className="py-2.5 px-3 text-right">MAE (tCO₂e)</th>
                <th className="py-2.5 px-3 text-right">RMSE (tCO₂e)</th>
                <th className="py-2.5 px-3 text-right">sMAPE (%)</th>
                <th className="py-2.5 px-5 text-right">MASE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
              <tr className={etsWinsMae ? 'bg-[#E6F2ED]/50 dark:bg-[#152E27]' : ''}>
                <td className="py-3 px-5 font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                  Damped Holt-Winters ETS(A, Ad, A)
                  <span className="ml-2 text-xs font-normal text-[#0D6B4F] dark:text-[#34D399]">
                    {etsWinsMae ? 'Lower Holdout Error' : ''}
                  </span>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                  {forecast.etsMetrics.mae}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                  {forecast.etsMetrics.rmse}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                  {forecast.etsMetrics.smape}%
                </td>
                <td className="py-3 px-5 text-right font-mono tabular-nums text-[#0D6B4F] dark:text-[#34D399] font-semibold">
                  {forecast.etsMetrics.mase}
                </td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                  Additive Linear + Fourier (Prophet-style baseline)
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                  {forecast.prophetMetrics.mae}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                  {forecast.prophetMetrics.rmse}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                  {forecast.prophetMetrics.smape}%
                </td>
                <td className="py-3 px-5 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                  {forecast.prophetMetrics.mase}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
