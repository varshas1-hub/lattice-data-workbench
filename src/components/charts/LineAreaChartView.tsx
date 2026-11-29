import React, { useMemo, useState } from 'react';
import { AggregationType, ColumnSchema, DataRow } from '../../types/data';
import {
  aggregateValues,
  formatCompactNumber,
  formatExactNumber,
  parseNumericValue,
} from '../../utils/dataParser';
import { useContainerSize } from '../../hooks/useContainerSize';
import { getSeriesColor } from './ChartPalette';

interface LineAreaChartViewProps {
  rows: DataRow[];
  columns: ColumnSchema[];
  xKey: string;
  yKeys: string[];
  groupKey?: string;
  aggregation: AggregationType;
  height?: number;
  compact?: boolean;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const LineAreaChartView: React.FC<LineAreaChartViewProps> = ({
  rows,
  columns,
  xKey,
  yKeys,
  groupKey,
  aggregation,
  height = 420,
  compact = false,
  svgRef,
}) => {
  const { containerRef, width } = useContainerSize(height);
  const [showArea, setShowArea] = useState(true);
  const [smoothCurve, setSmoothCurve] = useState(true);
  const [showPoints, setShowPoints] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const primaryY = yKeys[0] ?? '';

  const { points, seriesNames } = useMemo(() => {
    if (!xKey || rows.length === 0) {
      return { points: [] as { xLabel: string; values: Record<string, number> }[], seriesNames: [] as string[] };
    }

    const useGroupSplit = Boolean(groupKey && groupKey !== xKey && yKeys.length <= 1);
    const activeSeries = useGroupSplit
      ? Array.from(new Set(rows.map((r) => String(r[groupKey!] ?? 'Unspecified')))).slice(0, 6)
      : yKeys.length > 0
      ? yKeys
      : ['Count'];

    const order: string[] = [];
    const grouped = new Map<string, Map<string, number[]>>();

    for (const row of rows) {
      const label = String(row[xKey] ?? 'Unspecified');
      if (!grouped.has(label)) {
        grouped.set(label, new Map());
        order.push(label);
      }
      const bucket = grouped.get(label)!;

      if (useGroupSplit) {
        const s = String(row[groupKey!] ?? 'Unspecified');
        if (!activeSeries.includes(s)) continue;
        if (!bucket.has(s)) bucket.set(s, []);
        const val = primaryY ? parseNumericValue(row[primaryY]) : 1;
        if (val !== null) bucket.get(s)!.push(val);
      } else if (yKeys.length === 0) {
        if (!bucket.has('Count')) bucket.set('Count', []);
        bucket.get('Count')!.push(1);
      } else {
        for (const yk of activeSeries) {
          if (!bucket.has(yk)) bucket.set(yk, []);
          const val = parseNumericValue(row[yk]);
          if (val !== null) bucket.get(yk)!.push(val);
        }
      }
    }

    const resultPoints = order.map((label) => {
      const vals: Record<string, number> = {};
      const bucket = grouped.get(label)!;
      for (const s of activeSeries) {
        const arr = bucket.get(s) ?? [];
        vals[s] = arr.length > 0 ? aggregateValues(arr, yKeys.length === 0 ? 'count' : aggregation) : 0;
      }
      return { xLabel: label, values: vals };
    });

    return { points: resultPoints, seriesNames: activeSeries };
  }, [rows, xKey, yKeys, groupKey, aggregation, primaryY]);

  const labelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of columns) map.set(col.key, col.label);
    return map;
  }, [columns]);

  const { minVal, maxVal } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const pt of points) {
      for (const s of seriesNames) {
        const v = pt.values[s] ?? 0;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { minVal: 0, maxVal: 10 };
    const baselineMin = min >= 0 ? 0 : min * 1.1;
    const paddedMax = max === baselineMin ? baselineMin + 10 : max * 1.1;
    return { minVal: baselineMin, maxVal: paddedMax };
  }, [points, seriesNames]);

  if (points.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        No sequential records available for line visualization.
      </div>
    );
  }

  const padding = { top: 20, right: 24, bottom: compact ? 38 : 48, left: 60 };
  const chartW = Math.max(240, width - padding.left - padding.right);
  const chartH = Math.max(160, height - padding.top - padding.bottom);

  const getX = (idx: number) =>
    points.length === 1 ? chartW / 2 : (idx / (points.length - 1)) * chartW;
  const getY = (val: number) => {
    const ratio = (val - minVal) / (maxVal - minVal || 1);
    return chartH - ratio * chartH;
  };

  const buildPath = (coords: { x: number; y: number }[], closeArea: boolean) => {
    if (coords.length === 0) return '';
    if (coords.length === 1) {
      return `M ${coords[0].x} ${coords[0].y}`;
    }

    let d = `M ${coords[0].x} ${coords[0].y}`;
    if (!smoothCurve) {
      for (let i = 1; i < coords.length; i++) {
        d += ` L ${coords[i].x} ${coords[i].y}`;
      }
    } else {
      for (let i = 0; i < coords.length - 1; i++) {
        const p0 = coords[i];
        const p1 = coords[i + 1];
        const cx = (p0.x + p1.x) / 2;
        d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
      }
    }

    if (closeArea) {
      const baseY = getY(Math.max(0, minVal));
      d += ` L ${coords[coords.length - 1].x} ${baseY} L ${coords[0].x} ${baseY} Z`;
    }
    return d;
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            {seriesNames.map((s, idx) => (
              <span key={s} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-3 h-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: getSeriesColor(idx) }}
                />
                <span>{labelMap.get(s) ?? s}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArea((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                showArea
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              Area Fill
            </button>
            <button
              type="button"
              onClick={() => setSmoothCurve((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                smoothCurve
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              Smooth Curve
            </button>
            <button
              type="button"
              onClick={() => setShowPoints((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                showPoints
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              Markers
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} className="relative w-full" style={{ height }}>
        <svg
          ref={svgRef}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible select-none"
          role="img"
          aria-label="Line and area trend chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            {seriesNames.map((s, idx) => (
              <linearGradient key={s} id={`area-grad-${idx}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={getSeriesColor(idx)} stopOpacity={0.22} />
                <stop offset="100%" stopColor={getSeriesColor(idx)} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>

          <g transform={`translate(${padding.left},${padding.top})`}>
            {ticks.map((t) => {
              const yPos = chartH - t * chartH;
              const val = minVal + (maxVal - minVal) * t;
              return (
                <g key={t}>
                  <line
                    x1={0}
                    x2={chartW}
                    y1={yPos}
                    y2={yPos}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={-10}
                    y={yPos + 4}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                  >
                    {formatCompactNumber(val)}
                  </text>
                </g>
              );
            })}

            {seriesNames.map((s, sIdx) => {
              const coords = points.map((p, idx) => ({
                x: getX(idx),
                y: getY(p.values[s] ?? 0),
              }));
              const lineD = buildPath(coords, false);
              const areaD = showArea && coords.length > 1 ? buildPath(coords, true) : '';

              return (
                <g key={s}>
                  {areaD && <path d={areaD} fill={`url(#area-grad-${sIdx})`} />}
                  <path
                    d={lineD}
                    fill="none"
                    stroke={getSeriesColor(sIdx)}
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {showPoints &&
                    coords.map((c, idx) => (
                      <circle
                        key={idx}
                        cx={c.x}
                        cy={c.y}
                        r={hoverIdx === idx ? 5 : 3}
                        fill={getSeriesColor(sIdx)}
                        className="stroke-white dark:stroke-slate-900"
                        strokeWidth={1.5}
                      />
                    ))}
                </g>
              );
            })}

            {hoverIdx !== null && points[hoverIdx] && (
              <line
                x1={getX(hoverIdx)}
                x2={getX(hoverIdx)}
                y1={0}
                y2={chartH}
                className="stroke-slate-400 dark:stroke-slate-500"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}

            {points.map((pt, idx) => {
              const xPos = getX(idx);
              const sliceW = points.length === 1 ? chartW : chartW / points.length;
              const shouldLabel =
                points.length <= 10 || idx % Math.ceil(points.length / 8) === 0 || idx === points.length - 1;
              return (
                <g key={pt.xLabel}>
                  {shouldLabel && (
                    <text
                      x={xPos}
                      y={chartH + 20}
                      textAnchor="middle"
                      className="fill-slate-600 dark:fill-slate-400 text-[11px]"
                    >
                      {pt.xLabel.length > 12 ? `${pt.xLabel.slice(0, 11)}…` : pt.xLabel}
                    </text>
                  )}
                  <rect
                    x={xPos - sliceW / 2}
                    y={0}
                    width={sliceW}
                    height={chartH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {hoverIdx !== null && points[hoverIdx] && (
          <div
            className="pointer-events-none absolute z-20 min-w-44 px-3 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs shadow-lg border border-slate-700/60"
            style={{
              left: Math.min(
                Math.max(12, padding.left + getX(hoverIdx) - 80),
                width - 196
              ),
              top: 12,
            }}
          >
            <div className="font-medium text-slate-200 pb-1 mb-1 border-b border-slate-700/70">
              {points[hoverIdx].xLabel}
            </div>
            <div className="space-y-1">
              {seriesNames.map((s, idx) => (
                <div key={s} className="flex items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: getSeriesColor(idx) }}
                    />
                    <span className="truncate max-w-28">{labelMap.get(s) ?? s}</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatExactNumber(points[hoverIdx].values[s] ?? 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
