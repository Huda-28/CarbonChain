import { useMemo, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import * as topojson from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { GLOBAL_PORTS, ShippingRouteRecord } from '../data/seedData';
import { TransportMode } from '../lib/carbonEngine';

interface WorldRouteMapProps {
  routes: ShippingRouteRecord[];
  selectedRouteId?: string | null;
  onSelectRoute?: (route: ShippingRouteRecord) => void;
  compact?: boolean;
  dark?: boolean;
}

const WIDTH = 960;
const HEIGHT = 460;

export function getIntensityColor(
  level: ShippingRouteRecord['hotspotLevel'],
  dark = false
): string {
  if (level === 'Critical') return dark ? '#F87171' : '#B91C1C';
  if (level === 'Moderate') return dark ? '#FBBF24' : '#B45309';
  return dark ? '#34D399' : '#0D6B4F';
}

export function WorldRouteMap({
  routes,
  selectedRouteId,
  onSelectRoute,
  compact = false,
  dark = false,
}: WorldRouteMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { landPath, graticulePath, spherePath, pathGen, projection } = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>;
    const countries = topojson.feature(topo, topo.objects.countries);
    const proj = geoNaturalEarth1()
      .scale(compact ? 148 : 154)
      .translate([WIDTH / 2, HEIGHT / 2 + 28]);
    const pg = geoPath(proj);
    return {
      landPath: pg(countries) || '',
      graticulePath: pg(geoGraticule10()) || '',
      spherePath: pg({ type: 'Sphere' }) || '',
      pathGen: pg,
      projection: proj,
    };
  }, [compact]);

  const portMap = useMemo(
    () => new Map(GLOBAL_PORTS.map((p) => [p.id, p])),
    []
  );

  const activeRoute = useMemo(() => {
    const id = hoveredId || selectedRouteId;
    return routes.find((r) => r.id === id) ?? null;
  }, [hoveredId, selectedRouteId, routes]);

  const getModeDash = (mode: TransportMode) => {
    if (mode === 'air') return '5 4';
    if (mode === 'rail') return '2 2';
    return undefined;
  };

  const oceanBg = dark ? '#0A1513' : '#EBF1F0';
  const landFill = dark ? '#182A25' : '#D5DFDC';
  const landStroke = dark ? '#0F1D1A' : '#FFFFFF';
  const gratStroke = dark ? '#132420' : '#DCE5E3';
  const labelStroke = dark ? '#0A1513' : '#EBF1F0';
  const labelInk = dark ? '#E8F0ED' : '#0C1815';

  return (
    <div className="w-full">
      <div
        className="relative w-full overflow-hidden rounded-lg border border-[#DCE2E0] dark:border-[#1D302B]"
        style={{ backgroundColor: oceanBg }}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Global supply chain shipping routes and carbon hotspot map"
        >
          {/* Subtle sphere boundary & latitude/longitude graticule */}
          <path d={spherePath} fill={oceanBg} />
          <path d={graticulePath} fill="none" stroke={gratStroke} strokeWidth={0.6} />

          {/* Continents */}
          <path
            d={landPath}
            fill={landFill}
            stroke={landStroke}
            strokeWidth={0.75}
          />

          {/* Shipping & Air Great-Circle Arcs */}
          {routes.map((route) => {
            const origin = portMap.get(route.originId);
            const dest = portMap.get(route.destinationId);
            if (!origin || !dest) return null;

            const d = pathGen({
              type: 'LineString' as const,
              coordinates: [origin.coords, dest.coords],
            });
            if (!d) return null;

            const isSelected = route.id === selectedRouteId || route.id === hoveredId;
            const color = getIntensityColor(route.hotspotLevel, dark);
            const baseWidth = Math.min(4.0, Math.max(1.4, route.annualTonnesCo2e / 1250 + 1.2));

            return (
              <g key={route.id}>
                {/* Wide hit area */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(route.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectRoute?.(route)}
                />
                {/* Soft outer halo strictly on critical hotspot corridors */}
                {(route.hotspotLevel === 'Critical' || isSelected) && (
                  <path
                    d={d}
                    fill="none"
                    stroke={color}
                    strokeWidth={baseWidth + 5}
                    strokeOpacity={isSelected ? 0.22 : 0.12}
                    strokeLinecap="round"
                    className="pointer-events-none"
                  />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected ? baseWidth + 1.2 : baseWidth}
                  strokeOpacity={
                    hoveredId || selectedRouteId
                      ? isSelected
                        ? 0.98
                        : 0.22
                      : route.hotspotLevel === 'Critical'
                      ? 0.9
                      : 0.68
                  }
                  strokeDasharray={getModeDash(route.mode)}
                  strokeLinecap="round"
                  className="pointer-events-none transition-opacity duration-150"
                />
              </g>
            );
          })}

          {/* Port / Airport Markers */}
          {GLOBAL_PORTS.map((port) => {
            const projected = projection(port.coords);
            if (!projected) return null;
            const [cx, cy] = projected;
            const isEndpoint =
              activeRoute &&
              (activeRoute.originId === port.id || activeRoute.destinationId === port.id);

            return (
              <g key={port.id}>
                {isEndpoint && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={9}
                    fill={dark ? '#34D399' : '#0D6B4F'}
                    fillOpacity={0.2}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isEndpoint ? 5 : 3.2}
                  fill={isEndpoint ? (dark ? '#34D399' : '#0C1815') : dark ? '#0F1D1A' : '#FFFFFF'}
                  stroke={isEndpoint ? (dark ? '#08110F' : '#FFFFFF') : dark ? '#6B827A' : '#32453F'}
                  strokeWidth={1.6}
                />
                {(isEndpoint || (!compact && ['SHA', 'RTM', 'LAX', 'PSD', 'DXB', 'SGP', 'NYC'].includes(port.id))) && (
                  <text
                    x={cx + (port.id === 'PSD' ? -7 : 7)}
                    y={cy + (port.id === 'PSD' ? 12 : -5)}
                    textAnchor={port.id === 'PSD' ? 'end' : 'start'}
                    fontSize={10.5}
                    fontWeight={isEndpoint ? 700 : 500}
                    fill={labelInk}
                    className="select-none pointer-events-none"
                    style={{ paintOrder: 'stroke', stroke: labelStroke, strokeWidth: 3.2 }}
                  >
                    {port.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Live hover/selected tooltip bar */}
        {activeRoute && (
          <div className="px-4 py-2.5 bg-white dark:bg-[#0F1D1A] border-t border-[#DCE2E0] dark:border-[#1D302B] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-semibold"
                style={{ color: getIntensityColor(activeRoute.hotspotLevel, dark) }}
              >
                {activeRoute.hotspotLevel} Hotspot
              </span>
              <span className="text-[#8B9AA0]" aria-hidden="true">·</span>
              <span className="font-medium text-[#0C1815] dark:text-[#E8F0ED] truncate">
                {activeRoute.name}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums text-[#4D5E59] dark:text-[#96ABA4] shrink-0">
              <span>{activeRoute.intensityGPerTkm} g CO₂e/t·km</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0C1815] dark:text-[#E8F0ED] font-semibold">
                {activeRoute.annualTonnesCo2e.toLocaleString()} tCO₂e/yr
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4D5E59] dark:text-[#96ABA4]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-[#B91C1C] dark:bg-[#F87171] inline-block" aria-hidden="true" />
            Critical (&gt;300 g/t·km)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-[#B45309] dark:bg-[#FBBF24] inline-block" aria-hidden="true" />
            Moderate (16–300 g/t·km)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-[#0D6B4F] dark:bg-[#34D399] inline-block" aria-hidden="true" />
            Low (&le;15 g/t·km)
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[#4D5E59] dark:border-[#96ABA4] inline-block" aria-hidden="true" />
            Air freight
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-[#4D5E59] dark:border-[#96ABA4] inline-block" aria-hidden="true" />
            Sea / Road
          </span>
        </div>
      </div>
    </div>
  );
}
