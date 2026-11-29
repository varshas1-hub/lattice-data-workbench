import React, { useMemo, useState } from 'react';
import { ColumnSchema, DataRow } from '../../types/data';
import {
  computeLinearRegression,
  formatCompactNumber,
  formatExactNumber,
  parseNumericValue,
} from '../../utils/dataParser';
import { useContainerSize } from '../../hooks/useContainerSize';
import { getSeriesColor } from './ChartPalette';

interface ScatterBubbleViewProps {
  rows: DataRow[];
  columns: ColumnSchema[];
  xNumericKey: string;
  yNumericKey: string;
  sizeKey?: string;
  colorKey?: string;
  height?: number;
  compact?: boolean;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

interface ScatterPoint {
  x: number;
  y: number;
  sizeVal: number;
  group: string;
  rawRow: DataRow;
}

export const ScatterBubbleView: React.FC<ScatterBubbleViewProps> = ({
  rows,
  columns,
  xNumericKey,
  yNumericKey,
  sizeKey,
  colorKey,
  height = 420,
  compact = false,
  svgRef,
}) => {
  const { containerRef, width } = useContainerSize(height);
  const [showRegression, setShowRegression] = useState(true);
  const [hovered, setHovered] = useState<{
    point: ScatterPoint;
    px: number;
    py: number;
  } | null>(null);

  const labelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of columns) m.set(c.key, c.label);
    return m;
  }, [columns]);

  const { points, groups, xBounds, yBounds, sizeBounds, regression } = useMemo(() => {
    const pts: ScatterPoint[] = [];
    const groupSet = new Set<string>();

    for (const row of rows) {
      const xv = parseNumericValue(row[xNumericKey]);
      const yv = parseNumericValue(row[yNumericKey]);
      if (xv === null || yv === null) continue;
      const sv = sizeKey ? parseNumericValue(row[sizeKey]) ?? 1 : 1;
      const grp = colorKey ? String(row[colorKey] ?? 'All') : 'All';
      groupSet.add(grp);
      pts.push({ x: xv, y: yv, sizeVal: Math.max(0, sv), group: grp, rawRow: row });
    }

    if (pts.length === 0) {
      return {
        points: [],
        groups: [],
        xBounds: { min: 0, max: 10 },
        yBounds: { min: 0, max: 10 },
        sizeBounds: { min: 1, max: 1 },
        regression: null,
      };
    }

    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const ss = pts.map((p) => p.sizeVal);

    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);

    const xPad = (xMax - xMin) * 0.08 || 1;
    const yPad = (yMax - yMin) * 0.08 || 1;

    return {
      points: pts,
      groups: Array.from(groupSet).slice(0, 10),
      xBounds: { min: xMin - xPad, max: xMax + xPad },
      yBounds: { min: yMin - yPad, max: yMax + yPad },
      sizeBounds: { min: Math.min(...ss), max: Math.max(...ss) },
      regression: computeLinearRegression(pts.map((p) => ({ x: p.x, y: p.y }))),
    };
  }, [rows, xNumericKey, yNumericKey, sizeKey, colorKey]);

  if (!xNumericKey || !yNumericKey || points.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        Scatter and bubble plots require at least two numeric columns in the active dataset.
      </div>
    );
  }

  const padding = { top: 20, right: 28, bottom: compact ? 40 : 52, left: 64 };
  const chartW = Math.max(240, width - padding.left - padding.right);
  const chartH = Math.max(160, height - padding.top - padding.bottom);

  const mapX = (val: number) =>
    ((val - xBounds.min) / (xBounds.max - xBounds.min || 1)) * chartW;
  const mapY = (val: number) =>
    chartH - ((val - yBounds.min) / (yBounds.max - yBounds.min || 1)) * chartH;

  const mapRadius = (val: number) => {
    if (!sizeKey || sizeBounds.max === sizeBounds.min) return compact ? 5 : 6;
    const ratio = (val - sizeBounds.min) / (sizeBounds.max - sizeBounds.min);
    return 4 + Math.sqrt(ratio) * 14;
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            {groups.map((grp, idx) => (
              <span key={grp} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getSeriesColor(idx) }}
                />
                <span>{grp}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {regression && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                R² = {regression.rSquared.toFixed(3)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowRegression((v) => !v)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                showRegression
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              Trendline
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
          aria-label="Scatter and bubble plot"
        >
          <g transform={`translate(${padding.left},${padding.top})`}>
            {ticks.map((t) => {
              const yPos = chartH - t * chartH;
              const yVal = yBounds.min + (yBounds.max - yBounds.min) * t;
              const xPos = t * chartW;
              const xVal = xBounds.min + (xBounds.max - xBounds.min) * t;
              return (
                <g key={t}>
                  <line
                    x1={0}
                    x2={chartW}
                    y1={yPos}
                    y2={yPos}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={xPos}
                    x2={xPos}
                    y1={0}
                    y2={chartH}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={-10}
                    y={yPos + 4}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                  >
                    {formatCompactNumber(yVal)}
                  </text>
                  <text
                    x={xPos}
                    y={chartH + 18}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                  >
                    {formatCompactNumber(xVal)}
                  </text>
                </g>
              );
            })}

            {showRegression && regression && (
              <line
                x1={mapX(xBounds.min)}
                y1={mapY(regression.slope * xBounds.min + regression.intercept)}
                x2={mapX(xBounds.max)}
                y2={mapY(regression.slope * xBounds.max + regression.intercept)}
                className="stroke-slate-500 dark:stroke-slate-400"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            )}

            {points.map((pt, idx) => {
              const cx = mapX(pt.x);
              const cy = mapY(pt.y);
              const r = mapRadius(pt.sizeVal);
              const gIdx = Math.max(0, groups.indexOf(pt.group));
              const color = getSeriesColor(gIdx);
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={color}
                  fillOpacity={0.72}
                  stroke={color}
                  strokeWidth={1.5}
                  className="cursor-pointer transition-opacity duration-150 hover:fill-opacity-100"
                  onMouseEnter={() =>
                    setHovered({
                      point: pt,
                      px: padding.left + cx,
                      py: padding.top + cy,
                    })
                  }
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}

            {!compact && (
              <>
                <text
                  x={chartW / 2}
                  y={chartH + 40}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-xs font-medium"
                >
                  {labelMap.get(xNumericKey) ?? xNumericKey}
                </text>
                <text
                  x={-chartH / 2}
                  y={-46}
                  transform="rotate(-90)"
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-xs font-medium"
                >
                  {labelMap.get(yNumericKey) ?? yNumericKey}
                </text>
              </>
            )}
          </g>
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 min-w-44 px-3 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs shadow-lg border border-slate-700/60"
            style={{
              left: Math.min(Math.max(12, hovered.px + 12), width - 200),
              top: Math.max(8, hovered.py - 40),
            }}
          >
            {colorKey && (
              <div className="font-medium text-slate-200 mb-1 pb-1 border-b border-slate-700/70">
                {hovered.point.group}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">{labelMap.get(xNumericKey) ?? xNumericKey}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatExactNumber(hovered.point.x)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400">{labelMap.get(yNumericKey) ?? yNumericKey}</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatExactNumber(hovered.point.y)}
                </span>
              </div>
              {sizeKey && sizeKey !== xNumericKey && sizeKey !== yNumericKey && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-400">{labelMap.get(sizeKey) ?? sizeKey}</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatExactNumber(hovered.point.sizeVal)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
