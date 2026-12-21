import { useMemo, useState } from 'react';
import { SHIPPING_CORRIDORS, ShippingRouteRecord } from '../data/seedData';
import { TransportMode } from '../lib/carbonEngine';
import { WorldRouteMap, getIntensityColor } from './WorldRouteMap';

export function RoutesView({ dark }: { dark: boolean }) {
  const [modeFilter, setModeFilter] = useState<'all' | TransportMode>('all');
  const [hotspotFilter, setHotspotFilter] = useState<'all' | ShippingRouteRecord['hotspotLevel']>('all');
  const [selectedRoute, setSelectedRoute] = useState<ShippingRouteRecord | null>(SHIPPING_CORRIDORS[1]);

  const filteredRoutes = useMemo(() => {
    return SHIPPING_CORRIDORS.filter((r) => {
      if (modeFilter !== 'all' && r.mode !== modeFilter) return false;
      if (hotspotFilter !== 'all' && r.hotspotLevel !== hotspotFilter) return false;
      return true;
    });
  }, [modeFilter, hotspotFilter]);

  const totalTonnes = useMemo(
    () => filteredRoutes.reduce((acc, r) => acc + r.annualTonnesCo2e, 0),
    [filteredRoutes]
  );

  return (
    <div className="space-y-6">
      {/* Interactive Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-4 eco-panel rounded-xl px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EDF1F0] dark:bg-[#142520] rounded-lg">
            {(['all', 'air', 'sea', 'road', 'rail'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  modeFilter === m
                    ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs'
                    : 'text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0C1815] dark:hover:text-white'
                }`}
              >
                {m === 'all' ? 'All Modes' : m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EDF1F0] dark:bg-[#142520] rounded-lg">
            {(['all', 'Critical', 'Moderate', 'Low'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHotspotFilter(h)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  hotspotFilter === h
                    ? 'bg-white dark:bg-[#0D6B4F] text-[#0C1815] dark:text-white shadow-xs'
                    : 'text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0C1815] dark:hover:text-white'
                }`}
              >
                {h === 'all' ? 'All Hotspots' : h}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
          {filteredRoutes.length} corridors ·{' '}
          <span className="font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
            {totalTonnes.toLocaleString()} tCO₂e/yr
          </span>
        </p>
      </section>

      {/* Map + Selected Corridor Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 eco-panel rounded-xl p-5">
          <WorldRouteMap
            routes={filteredRoutes}
            selectedRouteId={selectedRoute?.id ?? null}
            onSelectRoute={(route) => setSelectedRoute(route)}
            dark={dark}
          />
        </div>

        <aside className="lg:col-span-4 eco-panel rounded-xl p-5 flex flex-col justify-between">
          {selectedRoute ? (
            <div className="space-y-4">
              <div>
                <p
                  className="text-xs font-semibold"
                  style={{ color: getIntensityColor(selectedRoute.hotspotLevel, dark) }}
                >
                  {selectedRoute.hotspotLevel} Carbon Hotspot · {selectedRoute.id}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                  {selectedRoute.name}
                </h2>
                <p className="mt-2 text-sm text-[#4D5E59] dark:text-[#96ABA4] leading-relaxed">
                  {selectedRoute.note}
                </p>
              </div>

              <dl className="divide-y divide-[#EDF1F0] dark:divide-[#192C27] text-sm border-t border-b border-[#EDF1F0] dark:border-[#192C27]">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#4D5E59] dark:text-[#96ABA4]">Transport Mode</dt>
                  <dd className="font-medium capitalize text-[#0C1815] dark:text-[#E8F0ED]">{selectedRoute.mode}</dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#4D5E59] dark:text-[#96ABA4]">Routed Distance</dt>
                  <dd className="font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                    {selectedRoute.distanceKm.toLocaleString()} km
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#4D5E59] dark:text-[#96ABA4]">Annual Cargo Mass</dt>
                  <dd className="font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                    {selectedRoute.annualVolumeTonnes.toLocaleString()} t
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#4D5E59] dark:text-[#96ABA4]">Emission Intensity</dt>
                  <dd
                    className="font-mono tabular-nums font-semibold"
                    style={{ color: getIntensityColor(selectedRoute.hotspotLevel, dark) }}
                  >
                    {selectedRoute.intensityGPerTkm} g CO₂e/t·km
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-[#4D5E59] dark:text-[#96ABA4]">Annual Footprint</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#0C1815] dark:text-[#E8F0ED]">
                    {selectedRoute.annualTonnesCo2e.toLocaleString()} tCO₂e
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="text-sm text-[#4D5E59] dark:text-[#96ABA4]">
              Select any shipping corridor on the map or table to inspect details.
            </p>
          )}
          <p className="mt-4 text-[11px] text-[#4D5E59] dark:text-[#96ABA4]">
            Natural Earth graticule projection · ISO 14083 Well-to-Wheel intensity thresholds.
          </p>
        </aside>
      </div>

      {/* Full Corridors Table */}
      <section className="eco-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#DCE2E0] dark:border-[#1D302B] bg-[#F7F9F8] dark:bg-[#132420] text-left text-xs font-medium text-[#4D5E59] dark:text-[#96ABA4]">
                <th className="py-2.5 px-5">Corridor</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3 text-right">Distance (km)</th>
                <th className="py-2.5 px-3 text-right">Volume (t)</th>
                <th className="py-2.5 px-3 text-right">Intensity (g/t·km)</th>
                <th className="py-2.5 px-3 text-right">Annual tCO₂e</th>
                <th className="py-2.5 px-5 text-right">Hotspot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F0] dark:divide-[#192C27]">
              {filteredRoutes.map((route) => {
                const isSelected = selectedRoute?.id === route.id;
                return (
                  <tr
                    key={route.id}
                    onClick={() => setSelectedRoute(route)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#E6F2ED]/80 dark:bg-[#163029]'
                        : 'hover:bg-[#F7F9F8] dark:hover:bg-[#142621]'
                    }`}
                  >
                    <td className="py-2.5 px-5 font-medium text-[#0C1815] dark:text-[#E8F0ED]">{route.name}</td>
                    <td className="py-2.5 px-3 text-xs capitalize text-[#4D5E59] dark:text-[#96ABA4]">{route.mode}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                      {route.distanceKm.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4]">
                      {route.annualVolumeTonnes.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0C1815] dark:text-[#E8F0ED]">
                      {route.intensityGPerTkm}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#0C1815] dark:text-[#E8F0ED]">
                      {route.annualTonnesCo2e.toLocaleString()}
                    </td>
                    <td
                      className="py-2.5 px-5 text-right text-xs font-semibold"
                      style={{ color: getIntensityColor(route.hotspotLevel, dark) }}
                    >
                      {route.hotspotLevel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
