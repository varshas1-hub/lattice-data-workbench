import React, { useMemo, useState } from 'react';
import { AggregationType, DataRow } from '../../types/data';
import {
  aggregateValues,
  formatCompactNumber,
  formatExactNumber,
  parseNumericValue,
} from '../../utils/dataParser';
import { getSeriesColor } from './ChartPalette';

interface PieDonutViewProps {
  rows: DataRow[];
  dimensionKey: string;
  metricKey: string;
  aggregation: AggregationType;
  compact?: boolean;
  onSelectCategory?: (columnKey: string, value: string) => void;
  activeFilterValues?: string[];
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const PieDonutView: React.FC<PieDonutViewProps> = ({
  rows,
  dimensionKey,
  metricKey,
  aggregation,
  compact = false,
  onSelectCategory,
  activeFilterValues = [],
  svgRef,
}) => {
  const [isDonut, setIsDonut] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const slices = useMemo(() => {
    if (!dimensionKey || rows.length === 0) return [];
    const grouped = new Map<string, number[]>();

    for (const row of rows) {
      const key = String(row[dimensionKey] ?? 'Unspecified');
      if (!grouped.has(key)) grouped.set(key, []);
      const val = metricKey ? parseNumericValue(row[metricKey]) : 1;
      if (val !== null) grouped.get(key)!.push(val);
    }

    const items = Array.from(grouped.entries())
      .map(([label, vals]) => ({
        label,
        value: Math.max(0, aggregateValues(vals, metricKey ? aggregation : 'count')),
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);

    // Collapse long tail beyond top 8 into "Other" for clean geometry
    if (items.length > 8) {
      const top = items.slice(0, 7);
      const otherSum = items.slice(7).reduce((acc, item) => acc + item.value, 0);
      top.push({ label: 'Other', value: otherSum });
      return top;
    }

    return items;
  }, [rows, dimensionKey, metricKey, aggregation]);

  const total = useMemo(() => slices.reduce((acc, s) => acc + s.value, 0), [slices]);

  if (slices.length === 0 || total <= 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        No positive breakdown values available for this dimension.
      </div>
    );
  }

  const size = compact ? 220 : 300;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = compact ? 86 : 118;
  const innerR = isDonut ? outerR * 0.6 : 0;

  let currentAngle = -Math.PI / 2;
  const arcs = slices.map((slice, idx) => {
    const frac = slice.value / total;
    const sweep = frac * Math.PI * 2;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;

    // Handle 100% single slice cleanly
    if (slices.length === 1) {
      return {
        ...slice,
        frac,
        idx,
        isFullCircle: true,
        path: '',
        midAngle: 0,
      };
    }

    const x1 = cx + outerR * Math.cos(startAngle);
    const y1 = cy + outerR * Math.sin(startAngle);
    const x2 = cx + outerR * Math.cos(endAngle);
    const y2 = cy + outerR * Math.sin(endAngle);
    const largeArc = sweep > Math.PI ? 1 : 0;

    let path = '';
    if (innerR > 0) {
      const ix1 = cx + innerR * Math.cos(endAngle);
      const iy1 = cy + innerR * Math.sin(endAngle);
      const ix2 = cx + innerR * Math.cos(startAngle);
      const iy2 = cy + innerR * Math.sin(startAngle);
      path = `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
    } else {
      path = `M ${cx} ${cy} L ${x1} ${y1} A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    }

    const midAngle = (startAngle + endAngle) / 2;
    return {
      ...slice,
      frac,
      idx,
      isFullCircle: false,
      path,
      midAngle,
    };
  });

  const activeSlice = hoveredIdx !== null ? arcs[hoveredIdx] : null;

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="flex items-center justify-end">
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setIsDonut(true)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isDonut
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Donut
            </button>
            <button
              type="button"
              onClick={() => setIsDonut(false)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                !isDonut
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Pie
            </button>
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-[220px_1fr]' : 'lg:grid-cols-[320px_1fr]'} items-center gap-6`}>
        <div className="flex items-center justify-center">
          <svg
            ref={svgRef}
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible select-none"
            role="img"
            aria-label="Distribution pie and donut chart"
          >
            {arcs.map((arc) => {
              const isHovered = hoveredIdx === arc.idx;
              const isDimmed =
                activeFilterValues.length > 0 && !activeFilterValues.includes(arc.label);
              const tx =
                isHovered && !arc.isFullCircle && arc.midAngle !== undefined
                  ? Math.cos(arc.midAngle) * 5
                  : 0;
              const ty =
                isHovered && !arc.isFullCircle && arc.midAngle !== undefined
                  ? Math.sin(arc.midAngle) * 5
                  : 0;

              if (arc.isFullCircle) {
                return (
                  <g key={arc.label}>
                    <circle cx={cx} cy={cy} r={outerR} fill={getSeriesColor(0)} />
                    {isDonut && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={innerR}
                        className="fill-white dark:fill-slate-900"
                      />
                    )}
                  </g>
                );
              }

              return (
                <path
                  key={arc.label}
                  d={arc.path}
                  fill={getSeriesColor(arc.idx)}
                  opacity={isDimmed ? 0.35 : 1}
                  transform={`translate(${tx}, ${ty})`}
                  className="stroke-white dark:stroke-slate-900 cursor-pointer transition-transform duration-150"
                  strokeWidth={2}
                  onMouseEnter={() => setHoveredIdx(arc.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => {
                    if (arc.label !== 'Other') onSelectCategory?.(dimensionKey, arc.label);
                  }}
                />
              );
            })}

            {isDonut && (
              <g className="pointer-events-none">
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  className="fill-slate-900 dark:fill-slate-100 text-lg font-semibold font-mono tabular-nums"
                >
                  {activeSlice ? formatCompactNumber(activeSlice.value) : formatCompactNumber(total)}
                </text>
                <text
                  x={cx}
                  y={cy + 16}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px]"
                >
                  {activeSlice
                    ? `${activeSlice.label.slice(0, 14)} (${(activeSlice.frac * 100).toFixed(1)}%)`
                    : 'Total'}
                </text>
              </g>
            )}
          </svg>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-b border-slate-100 dark:border-slate-800/80">
          {arcs.map((arc) => {
            const isDimmed =
              activeFilterValues.length > 0 && !activeFilterValues.includes(arc.label);
            return (
              <button
                key={arc.label}
                type="button"
                onMouseEnter={() => setHoveredIdx(arc.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => {
                  if (arc.label !== 'Other') onSelectCategory?.(dimensionKey, arc.label);
                }}
                className={`w-full flex items-center justify-between gap-4 py-2 px-2 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                  isDimmed ? 'opacity-40' : ''
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: getSeriesColor(arc.idx) }}
                  />
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {arc.label}
                  </span>
                </span>
                <span className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {formatExactNumber(arc.value)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 w-12 text-right">
                    {(arc.frac * 100).toFixed(1)}%
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
