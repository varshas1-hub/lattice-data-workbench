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

interface BarChartViewProps {
  rows: DataRow[];
  columns: ColumnSchema[];
  xKey: string;
  yKeys: string[];
  groupKey?: string;
  aggregation: AggregationType;
  height?: number;
  compact?: boolean;
  onSelectCategory?: (columnKey: string, value: string) => void;
  activeFilterValues?: string[];
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

type BarLayoutMode = 'grouped' | 'stacked';
type BarOrientation = 'vertical' | 'horizontal';
type SortMode = 'natural' | 'desc' | 'asc';

export const BarChartView: React.FC<BarChartViewProps> = ({
  rows,
  columns,
  xKey,
  yKeys,
  groupKey,
  aggregation,
  height = 420,
  compact = false,
  onSelectCategory,
  activeFilterValues = [],
  svgRef,
}) => {
  const { containerRef, width } = useContainerSize(height);
  const [layoutMode, setLayoutMode] = useState<BarLayoutMode>('grouped');
  const [orientation, setOrientation] = useState<BarOrientation>('vertical');
  const [sortMode, setSortMode] = useState<SortMode>('natural');
  const [hovered, setHovered] = useState<{
    category: string;
    series: string;
    value: number;
    x: number;
    y: number;
  } | null>(null);

  const primaryY = yKeys[0] ?? '';

  const { categories, seriesNames, matrix } = useMemo(() => {
    if (!xKey || rows.length === 0) {
      return { categories: [] as string[], seriesNames: [] as string[], matrix: new Map<string, Map<string, number>>() };
    }

    const useGroupSplit = Boolean(groupKey && groupKey !== xKey && yKeys.length <= 1);
    const activeSeries = useGroupSplit
      ? Array.from(new Set(rows.map((r) => String(r[groupKey!] ?? 'Unspecified')))).slice(0, 8)
      : yKeys.length > 0
      ? yKeys
      : ['Count'];

    const catOrder: string[] = [];
    const bucket = new Map<string, Map<string, number[]>>();

    for (const row of rows) {
      const cat = String(row[xKey] ?? 'Unspecified');
      if (!bucket.has(cat)) {
        bucket.set(cat, new Map());
        catOrder.push(cat);
      }
      const catMap = bucket.get(cat)!;

      if (useGroupSplit) {
        const sName = String(row[groupKey!] ?? 'Unspecified');
        if (!activeSeries.includes(sName)) continue;
        if (!catMap.has(sName)) catMap.set(sName, []);
        const val = primaryY ? parseNumericValue(row[primaryY]) : 1;
        if (val !== null) catMap.get(sName)!.push(val);
      } else if (yKeys.length === 0) {
        if (!catMap.has('Count')) catMap.set('Count', []);
        catMap.get('Count')!.push(1);
      } else {
        for (const yk of activeSeries) {
          if (!catMap.has(yk)) catMap.set(yk, []);
          const val = parseNumericValue(row[yk]);
          if (val !== null) catMap.get(yk)!.push(val);
        }
      }
    }

    const aggMatrix = new Map<string, Map<string, number>>();
    for (const cat of catOrder) {
      const inner = new Map<string, number>();
      const rawMap = bucket.get(cat)!;
      for (const sName of activeSeries) {
        const vals = rawMap.get(sName) ?? [];
        inner.set(sName, vals.length > 0 ? aggregateValues(vals, yKeys.length === 0 ? 'count' : aggregation) : 0);
      }
      aggMatrix.set(cat, inner);
    }

    const totals = new Map<string, number>();
    for (const cat of catOrder) {
      let sum = 0;
      for (const sName of activeSeries) {
        sum += aggMatrix.get(cat)?.get(sName) ?? 0;
      }
      totals.set(cat, sum);
    }

    const sortedCats = [...catOrder];
    if (sortMode === 'desc') {
      sortedCats.sort((a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0));
    } else if (sortMode === 'asc') {
      sortedCats.sort((a, b) => (totals.get(a) ?? 0) - (totals.get(b) ?? 0));
    }

    return {
      categories: sortedCats.slice(0, 24),
      seriesNames: activeSeries,
      matrix: aggMatrix,
    };
  }, [rows, xKey, yKeys, groupKey, aggregation, primaryY, sortMode]);

  const seriesLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of columns) map.set(col.key, col.label);
    return map;
  }, [columns]);

  const maxValue = useMemo(() => {
    let max = 0;
    for (const cat of categories) {
      const catMap = matrix.get(cat);
      if (!catMap) continue;
      if (layoutMode === 'stacked') {
        let stackSum = 0;
        for (const s of seriesNames) stackSum += Math.max(0, catMap.get(s) ?? 0);
        if (stackSum > max) max = stackSum;
      } else {
        for (const s of seriesNames) {
          const v = catMap.get(s) ?? 0;
          if (v > max) max = v;
        }
      }
    }
    return max === 0 ? 10 : max * 1.1;
  }, [categories, matrix, layoutMode, seriesNames]);

  if (categories.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        No categorical or numeric values available for the current selection.
      </div>
    );
  }

  const padding = orientation === 'vertical'
    ? { top: 20, right: 20, bottom: compact ? 42 : 56, left: 60 }
    : { top: 16, right: 28, bottom: 36, left: 112 };

  const chartW = Math.max(240, width - padding.left - padding.right);
  const chartH = Math.max(160, height - padding.top - padding.bottom);
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            {seriesNames.map((s, idx) => (
              <span key={s} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: getSeriesColor(idx) }}
                />
                <span>{seriesLabelMap.get(s) ?? s}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {seriesNames.length > 1 && (
              <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700/80">
                {(['grouped', 'stacked'] as BarLayoutMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLayoutMode(mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      layoutMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700/80">
              {(['vertical', 'horizontal'] as BarOrientation[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setOrientation(dir)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    orientation === dir
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700/80">
              {(
                [
                  { id: 'natural', label: 'Default' },
                  { id: 'desc', label: 'High–Low' },
                  { id: 'asc', label: 'Low–High' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSortMode(item.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    sortMode === item.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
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
          aria-label="Bar chart visualization"
        >
          <g transform={`translate(${padding.left},${padding.top})`}>
            {orientation === 'vertical' ? (
              <>
                {ticks.map((t) => {
                  const yPos = chartH - t * chartH;
                  const val = maxValue * t;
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

                {categories.map((cat, catIdx) => {
                  const groupSlotW = chartW / categories.length;
                  const barPadding = Math.min(12, groupSlotW * 0.22);
                  const usableW = Math.max(6, groupSlotW - barPadding);
                  const xStart = catIdx * groupSlotW + barPadding / 2;
                  const catMap = matrix.get(cat);
                  const isDimmed = activeFilterValues.length > 0 && !activeFilterValues.includes(cat);

                  let stackOffset = 0;

                  return (
                    <g key={cat} opacity={isDimmed ? 0.35 : 1}>
                      {seriesNames.map((s, sIdx) => {
                        const val = Math.max(0, catMap?.get(s) ?? 0);
                        const barH = (val / maxValue) * chartH;
                        let bx = xStart;
                        let bw = usableW;
                        let by = chartH - barH;

                        if (layoutMode === 'grouped') {
                          const gap = seriesNames.length > 1 ? 2 : 0;
                          bw = Math.max(2, (usableW - gap * (seriesNames.length - 1)) / seriesNames.length);
                          bx = xStart + sIdx * (bw + gap);
                        } else {
                          by = chartH - stackOffset - barH;
                          stackOffset += barH;
                        }

                        return (
                          <rect
                            key={s}
                            x={bx}
                            y={by}
                            width={bw}
                            height={Math.max(0, barH)}
                            rx={layoutMode === 'stacked' ? 1 : 2}
                            fill={getSeriesColor(sIdx)}
                            className="cursor-pointer transition-opacity duration-150 hover:opacity-85"
                            onMouseEnter={() =>
                              setHovered({
                                category: cat,
                                series: seriesLabelMap.get(s) ?? s,
                                value: val,
                                x: padding.left + bx + bw / 2,
                                y: padding.top + by,
                              })
                            }
                            onMouseLeave={() => setHovered(null)}
                            onClick={() => onSelectCategory?.(xKey, cat)}
                          />
                        );
                      })}

                      {(categories.length <= 12 || catIdx % Math.ceil(categories.length / 10) === 0) && (
                        <text
                          x={xStart + usableW / 2}
                          y={chartH + 18}
                          textAnchor="middle"
                          className="fill-slate-600 dark:fill-slate-400 text-[11px]"
                        >
                          {cat.length > 12 ? `${cat.slice(0, 11)}…` : cat}
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            ) : (
              <>
                {ticks.map((t) => {
                  const xPos = t * chartW;
                  const val = maxValue * t;
                  return (
                    <g key={t}>
                      <line
                        x1={xPos}
                        x2={xPos}
                        y1={0}
                        y2={chartH}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeDasharray={t === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={xPos}
                        y={chartH + 18}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono tabular-nums"
                      >
                        {formatCompactNumber(val)}
                      </text>
                    </g>
                  );
                })}

                {categories.map((cat, catIdx) => {
                  const rowSlotH = chartH / categories.length;
                  const rowPad = Math.min(8, rowSlotH * 0.22);
                  const usableH = Math.max(4, rowSlotH - rowPad);
                  const yStart = catIdx * rowSlotH + rowPad / 2;
                  const catMap = matrix.get(cat);
                  const isDimmed = activeFilterValues.length > 0 && !activeFilterValues.includes(cat);

                  let stackOffset = 0;

                  return (
                    <g key={cat} opacity={isDimmed ? 0.35 : 1}>
                      <text
                        x={-10}
                        y={yStart + usableH / 2 + 4}
                        textAnchor="end"
                        className="fill-slate-600 dark:fill-slate-400 text-[11px]"
                      >
                        {cat.length > 15 ? `${cat.slice(0, 14)}…` : cat}
                      </text>

                      {seriesNames.map((s, sIdx) => {
                        const val = Math.max(0, catMap?.get(s) ?? 0);
                        const barW = (val / maxValue) * chartW;
                        let by = yStart;
                        let bh = usableH;
                        let bx = 0;

                        if (layoutMode === 'grouped') {
                          const gap = seriesNames.length > 1 ? 2 : 0;
                          bh = Math.max(2, (usableH - gap * (seriesNames.length - 1)) / seriesNames.length);
                          by = yStart + sIdx * (bh + gap);
                        } else {
                          bx = stackOffset;
                          stackOffset += barW;
                        }

                        return (
                          <rect
                            key={s}
                            x={bx}
                            y={by}
                            width={Math.max(0, barW)}
                            height={bh}
                            rx={2}
                            fill={getSeriesColor(sIdx)}
                            className="cursor-pointer transition-opacity duration-150 hover:opacity-85"
                            onMouseEnter={() =>
                              setHovered({
                                category: cat,
                                series: seriesLabelMap.get(s) ?? s,
                                value: val,
                                x: padding.left + bx + barW,
                                y: padding.top + by + bh / 2,
                              })
                            }
                            onMouseLeave={() => setHovered(null)}
                            onClick={() => onSelectCategory?.(xKey, cat)}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </>
            )}
          </g>
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs shadow-lg border border-slate-700/60"
            style={{
              left: Math.min(Math.max(12, hovered.x - 60), width - 170),
              top: Math.max(8, hovered.y - 52),
            }}
          >
            <div className="font-medium text-slate-200">{hovered.category}</div>
            <div className="flex items-center justify-between gap-4 mt-0.5">
              <span className="text-slate-400">{hovered.series}</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatExactNumber(hovered.value)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
