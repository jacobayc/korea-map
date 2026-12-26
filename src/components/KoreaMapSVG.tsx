import React, { useMemo } from 'react';
import mapDataRaw from '../data/koreaMapPaths.json';
import { getProvinceKnowledge, getRegionKnowledge } from '../data/regionKnowledge';
import type {
  KoreaMapData,
  MapFilterTheme,
  MapVisualTheme,
  ProvincePathData,
  RegionPathData,
} from '../types/map';

export const KOREA_MAP_DATA = mapDataRaw as KoreaMapData;

// Deterministic pastel shade variations for sigungu inside a province
function getSubRegionColor(baseHex: string, index: number): string {
  const paletteAdjust = [0, 12, -10, 20, -16, 8, -6];
  const shift = paletteAdjust[index % paletteAdjust.length];
  const hex = baseHex.replace('#', '');
  const r = Math.min(255, Math.max(0, parseInt(hex.slice(0, 2), 16) + shift));
  const g = Math.min(255, Math.max(0, parseInt(hex.slice(2, 4), 16) + shift));
  const b = Math.min(255, Math.max(0, parseInt(hex.slice(4, 6), 16) + shift));
  return `rgb(${r}, ${g}, ${b})`;
}

interface KoreaMapSVGProps {
  granularity: 'province' | 'region';
  focusedProvinceId?: string | null;
  capitalZoom?: boolean;
  visualTheme: MapVisualTheme;
  filterTheme?: MapFilterTheme;
  hideLabels?: boolean;
  colorByStamp?: boolean;
  selectedId?: string | null;
  stampedIds?: string[];
  visitedIds?: string[];
  highlightTargetId?: string | null;
  hintProvinceId?: string | null;
  hintPulseId?: string | null;
  flashFeedback?: { id: string; type: 'correct' | 'wrong' } | null;
  onSelectProvince?: (province: ProvincePathData) => void;
  onSelectRegion?: (region: RegionPathData) => void;
}

export const KoreaMapSVG: React.FC<KoreaMapSVGProps> = ({
  granularity,
  focusedProvinceId = null,
  capitalZoom = false,
  visualTheme,
  filterTheme = 'all',
  hideLabels = false,
  colorByStamp = false,
  selectedId = null,
  stampedIds = [],
  visitedIds = [],
  highlightTargetId = null,
  hintProvinceId = null,
  hintPulseId = null,
  flashFeedback = null,
  onSelectProvince,
  onSelectRegion,
}) => {
  const stampedSet = useMemo(() => new Set(stampedIds), [stampedIds]);
  const visitedSet = useMemo(() => new Set(visitedIds), [visitedIds]);

  const provColorMap = useMemo(
    () => Object.fromEntries(KOREA_MAP_DATA.provinces.map((p) => [p.id, p.color])),
    []
  );

  // Compute dynamic SVG viewBox for smooth zoom-in (Full / Capital / Focused Province)
  const viewBoxStr = useMemo(() => {
    const { width, height } = KOREA_MAP_DATA.viewBox;
    if (focusedProvinceId) {
      if (focusedProvinceId === 'jeju') {
        const b = KOREA_MAP_DATA.jejuInsetBox;
        return `${b.x - 10} ${b.y - 10} ${b.width + 20} ${b.height + 20}`;
      }
      const prov = KOREA_MAP_DATA.provinces.find((p) => p.id === focusedProvinceId);
      if (prov) {
        const [x0, y0, x1, y1] = prov.bbox;
        const pad = Math.max(24, Math.max(x1 - x0, y1 - y0) * 0.14);
        const w = Math.max(120, x1 - x0 + pad * 2);
        const h = Math.max(120, y1 - y0 + pad * 2);
        return `${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
      }
    }
    if (capitalZoom) {
      const [x0, y0, x1, y1] = KOREA_MAP_DATA.capitalBbox;
      const pad = 22;
      return `${(x0 - pad).toFixed(1)} ${(y0 - pad).toFixed(1)} ${(x1 - x0 + pad * 2).toFixed(1)} ${(y1 - y0 + pad * 2).toFixed(1)}`;
    }
    return `0 0 ${width} ${height}`;
  }, [focusedProvinceId, capitalZoom]);

  // Scale font size inversely with zoom level
  const labelScale = useMemo(() => {
    const parts = viewBoxStr.split(' ').map(Number);
    const currentW = parts[2] || 800;
    return currentW / 800;
  }, [viewBoxStr]);

  const visibleRegions = useMemo(() => {
    if (focusedProvinceId) {
      return KOREA_MAP_DATA.regions.filter((r) => r.provinceId === focusedProvinceId);
    }
    return KOREA_MAP_DATA.regions;
  }, [focusedProvinceId]);

  const isBlank = visualTheme === 'blank';
  const showJejuBox = !capitalZoom && (!focusedProvinceId || focusedProvinceId === 'jeju');

  const getFill = (id: string, baseColor: string, isMatchingFilter: boolean): string => {
    if (flashFeedback?.id === id) {
      return flashFeedback.type === 'correct' ? '#22c55e' : '#ef4444';
    }
    if (highlightTargetId === id) {
      return '#f97316';
    }
    if (selectedId === id) {
      return isBlank ? '#dbeafe' : '#3b82f6';
    }
    if (colorByStamp && !stampedSet.has(id)) {
      return '#f3f4f6';
    }
    if (isBlank) {
      return isMatchingFilter && filterTheme !== 'all' ? '#fef08a' : '#ffffff';
    }
    return baseColor;
  };

  return (
    <div className={`map-svg-wrap ${isBlank ? 'blank-theme' : ''}`}>
      <svg
        viewBox={viewBoxStr}
        className="korea-svg"
        role="img"
        aria-label="대한민국 인터랙티브 지도"
      >
        {/* Jeju Inset Box */}
        {showJejuBox && (
          <g>
            <rect
              x={KOREA_MAP_DATA.jejuInsetBox.x}
              y={KOREA_MAP_DATA.jejuInsetBox.y}
              width={KOREA_MAP_DATA.jejuInsetBox.width}
              height={KOREA_MAP_DATA.jejuInsetBox.height}
              rx={10}
              fill={isBlank ? '#ffffff' : '#dceefb'}
              stroke="#1f2430"
              strokeWidth={2 * labelScale}
            />
            {!focusedProvinceId && (
              <text
                x={KOREA_MAP_DATA.jejuInsetBox.x + 12}
                y={KOREA_MAP_DATA.jejuInsetBox.y + 18}
                fontSize={11 * labelScale}
                fontWeight={700}
                fill="#475569"
              >
                제주특별자치도
              </text>
            )}
          </g>
        )}

        {/* LEVEL 1: 17 Provinces */}
        {granularity === 'province' && (
          <g>
            {KOREA_MAP_DATA.provinces.map((prov) => {
              const knowledge = getProvinceKnowledge(prov.id);
              const matchesFilter =
                filterTheme === 'all' || (knowledge?.tags.includes(filterTheme) ?? false);
              const fill = getFill(prov.id, prov.color, matchesFilter);
              const isSelected = selectedId === prov.id;
              const isHint = hintPulseId === prov.id || hintProvinceId === prov.id;
              const isSmall = ['seoul', 'sejong', 'daejeon', 'gwangju', 'ulsan', 'busan'].includes(
                prov.id
              );

              return (
                <g key={prov.id} onClick={() => onSelectProvince?.(prov)}>
                  <path
                    d={prov.d}
                    fill={fill}
                    stroke={isSelected ? '#1d4ed8' : '#1f2430'}
                    strokeWidth={(isSelected ? 3.2 : 2) * labelScale}
                    strokeLinejoin="round"
                    className={`map-region-path ${isSelected ? 'selected' : ''} ${
                      !matchesFilter ? 'dimmed' : ''
                    } ${isHint ? 'pulse-hint' : ''}`}
                  />
                  {/* Generous invisible hit circle for small metro cities */}
                  {isSmall && (
                    <circle
                      cx={prov.cx}
                      cy={prov.cy}
                      r={18 * labelScale}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                    />
                  )}
                </g>
              );
            })}

            {/* Labels & Icons */}
            {KOREA_MAP_DATA.provinces.map((prov) => {
              const knowledge = getProvinceKnowledge(prov.id);
              const matchesFilter =
                filterTheme === 'all' || (knowledge?.tags.includes(filterTheme) ?? false);
              if (!matchesFilter) return null;
              const isVisited = visitedSet.has(prov.id);
              const isStamped = stampedSet.has(prov.id);

              // Slightly nudge Gyeonggi label below Seoul so it doesn't collide
              const lx = prov.id === 'gyeonggi' ? prov.cx + 16 : prov.cx;
              const ly = prov.id === 'gyeonggi' ? prov.cy + 28 : prov.cy;

              return (
                <g key={`lbl-${prov.id}`} style={{ pointerEvents: 'none' }}>
                  {filterTheme === 'food' && knowledge?.specialties[0] && (
                    <text
                      x={lx}
                      y={ly - 16 * labelScale}
                      fontSize={18 * labelScale}
                      textAnchor="middle"
                    >
                      {knowledge.specialties[0].icon}
                    </text>
                  )}
                  {!hideLabels && (
                    <text
                      x={lx}
                      y={ly}
                      fontSize={15 * labelScale}
                      className={`map-label ${isBlank ? 'blank-label' : ''}`}
                    >
                      {prov.shortName}
                    </text>
                  )}
                  {(isVisited || isStamped) && !hideLabels && (
                    <text
                      x={lx + 20 * labelScale}
                      y={ly - 8 * labelScale}
                      fontSize={11 * labelScale}
                      textAnchor="middle"
                    >
                      {isVisited ? '❤️' : '⭐'}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* LEVEL 2: 163 Detailed Cities & Counties */}
        {granularity === 'region' && (
          <g>
            {/* Optional dim background of other provinces when focused */}
            {focusedProvinceId &&
              KOREA_MAP_DATA.provinces
                .filter((p) => p.id !== focusedProvinceId && p.id !== 'jeju')
                .map((p) => (
                  <path
                    key={`bg-${p.id}`}
                    d={p.d}
                    fill="#eef2f6"
                    stroke="#cbd5e1"
                    strokeWidth={1 * labelScale}
                    style={{ pointerEvents: 'none' }}
                  />
                ))}

            {visibleRegions.map((region, idx) => {
              const knowledge = getRegionKnowledge(region);
              const matchesFilter =
                filterTheme === 'all' || knowledge.tags.includes(filterTheme);
              const baseColor = getSubRegionColor(
                provColorMap[region.provinceId] || '#e2e8f0',
                idx
              );
              const fill = getFill(region.id, baseColor, matchesFilter);
              const isSelected = selectedId === region.id;
              const isHint = hintPulseId === region.id;
              const bw = region.bbox[2] - region.bbox[0];
              const bh = region.bbox[3] - region.bbox[1];
              const isTiny = bw < 22 || bh < 22;

              return (
                <g key={region.id} onClick={() => onSelectRegion?.(region)}>
                  <path
                    d={region.d}
                    fill={fill}
                    stroke={isSelected ? '#1d4ed8' : isBlank ? '#64748b' : '#475569'}
                    strokeWidth={(isSelected ? 2.4 : 0.95) * labelScale}
                    strokeLinejoin="round"
                    className={`map-region-path ${isSelected ? 'selected' : ''} ${
                      !matchesFilter ? 'dimmed' : ''
                    } ${isHint ? 'pulse-hint' : ''}`}
                  />
                  {isTiny && (
                    <circle
                      cx={region.cx}
                      cy={region.cy}
                      r={14 * labelScale}
                      fill="transparent"
                      style={{ cursor: 'pointer' }}
                    />
                  )}
                </g>
              );
            })}

            {/* Thick Province Border Overlay (matches reference image aesthetic) */}
            {KOREA_MAP_DATA.provinces
              .filter((p) => !focusedProvinceId || p.id === focusedProvinceId)
              .map((prov) => {
                const isHintProv = hintProvinceId === prov.id;
                return (
                  <path
                    key={`border-${prov.id}`}
                    d={prov.d}
                    fill="none"
                    stroke={isHintProv ? '#ea580c' : '#111827'}
                    strokeWidth={(isHintProv ? 4 : 2.1) * labelScale}
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                );
              })}

            {/* Detailed Labels & Specialty Icons */}
            {visibleRegions.map((region) => {
              const knowledge = getRegionKnowledge(region);
              const matchesFilter =
                filterTheme === 'all' || knowledge.tags.includes(filterTheme);
              if (!matchesFilter) return null;

              const bw = region.bbox[2] - region.bbox[0];
              // Avoid extreme clutter on full national view for ultra-tiny capital cities unless zoomed in
              const tooSmallInFull =
                !focusedProvinceId && !capitalZoom && bw < 16 && region.id !== 'gyeongbuk-울릉';
              const isVisited = visitedSet.has(region.id);

              return (
                <g key={`rlbl-${region.id}`} style={{ pointerEvents: 'none' }}>
                  {filterTheme === 'food' &&
                    (!tooSmallInFull || focusedProvinceId || capitalZoom) &&
                    knowledge.specialties[0] && (
                      <text
                        x={region.cx}
                        y={region.cy - 10 * labelScale}
                        fontSize={13 * labelScale}
                        textAnchor="middle"
                      >
                        {knowledge.specialties[0].icon}
                      </text>
                    )}
                  {!hideLabels && !tooSmallInFull && (
                    <text
                      x={region.cx}
                      y={region.cy}
                      fontSize={(focusedProvinceId || capitalZoom ? 12.5 : 9.2) * labelScale}
                      className={`map-label ${isBlank ? 'blank-label' : ''}`}
                    >
                      {region.name}
                    </text>
                  )}
                  {isVisited && !hideLabels && !tooSmallInFull && (
                    <text
                      x={region.cx + 12 * labelScale}
                      y={region.cy - 6 * labelScale}
                      fontSize={9 * labelScale}
                      textAnchor="middle"
                    >
                      ❤️
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {capitalZoom && (
        <div className="map-overlay-badge">🔍 수도권 확대 보기 (서울 · 인천 · 경기)</div>
      )}
      {focusedProvinceId && (
        <div className="map-overlay-badge">
          📍{' '}
          {KOREA_MAP_DATA.provinces.find((p) => p.id === focusedProvinceId)?.name} 세부 시·군
        </div>
      )}
    </div>
  );
};
