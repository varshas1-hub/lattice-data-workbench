import React, { useMemo, useState } from 'react';
import { AggregationType, DataRow } from '../../types/data';
import {
  aggregateValues,
  formatCompactNumber,
  formatExactNumber,
  parseNumericValue,
} from '../../utils/dataParser';
import { interpolateColor } from './ChartPalette';

interface HeatmapViewProps {
  rows: DataRow[];
  rowKey: string;
  colKey: string;
  metricKey: string;
  aggregation: AggregationType;
  isDark: boolean;
}

export const HeatmapView: React.FC<HeatmapViewProps> = ({
  rows,
  rowKey,
  colKey,
  metricKey,
  aggregation,
  isDark,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{
    r: string;
    c: string;
    value: number;
    count: number;
  } | null>(null);

  const { rowLabels, colLabels, cellMap, minVal, maxVal } = useMemo(() => {
    if (!rowKey || !colKey || rows.length === 0) {
      return {
        rowLabels: [] as string[],
        colLabels: [] as string[],
        cellMap: new Map<string, { value: number; count: number }>(),
        minVal: 0,
        maxVal: 0,
      };
    }

    const rSet = new Set<string>();
    const cSet = new Set<string>();
    const buckets = new Map<string, number[]>();

    for (const row of rows) {
      const rVal = String(row[rowKey] ?? 'Unspecified');
      const cVal = String(row[colKey] ?? 'Unspecified');
      rSet.add(rVal);
      cSet.add(cVal);
      const id = `${rVal}|||${cVal}`;
      if (!buckets.has(id)) buckets.set(id, []);
      const num = metricKey ? parseNumericValue(row[metricKey]) : 1;
      if (num !== null) buckets.get(id)!.push(num);
    }

    const rLabels = Array.from(rSet).slice(0, 18);
    const cLabels = Array.from(cSet).slice(0, 14);
    const map = new Map<string, { value: number; count: number }>();

    let min = Infinity;
    let max = -Infinity;

    for (const r of rLabels) {
      for (const c of cLabels) {
        const id = `${r}|||${c}`;
        const arr = buckets.get(id) ?? [];
        if (arr.length > 0) {
          const val = aggregateValues(arr, metricKey ? aggregation : 'count');
          map.set(id, { value: val, count: arr.length });
          if (val < min) min = val;
          if (val > max) max = val;
        }
      }
    }

    if (!Number.isFinite(min)) {
      min = 0;
      max = 1;
    }

    return { rowLabels: rLabels, colLabels: cLabels, cellMap: map, minVal: min, maxVal: max };
  }, [rows, rowKey, colKey, metricKey, aggregation]);

  if (rowLabels.length === 0 || colLabels.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        Select a row dimension and column dimension to build the matrix heatmap.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span>Low</span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {formatCompactNumber(minVal)}
          </span>
          <div
            className="w-36 h-2.5 rounded-xs border border-slate-200 dark:border-slate-700"
            style={{
              background: isDark
                ? 'linear-gradient(to right, rgb(30,41,59), rgb(2,132,199), rgb(56,189,248))'
                : 'linear-gradient(to right, rgb(239,246,255), rgb(59,130,246), rgb(30,58,138))',
            }}
          />
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {formatCompactNumber(maxVal)}
          </span>
          <span>High</span>
        </div>

        {hoveredCell ? (
          <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
            {hoveredCell.r} · {hoveredCell.c}: <strong>{formatExactNumber(hoveredCell.value)}</strong>{' '}
            <span className="text-slate-500 dark:text-slate-400">({hoveredCell.count} rows)</span>
          </div>
        ) : (
          <div className="text-slate-400 dark:text-slate-500">Hover any cell to inspect exact values</div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="py-2 pr-3 text-left font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 sticky left-0 bg-white dark:bg-slate-900">
                {rowKey} \ {colKey}
              </th>
              {colLabels.map((c) => (
                <th
                  key={c}
                  className="py-2 px-2 text-center font-medium text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowLabels.map((r) => (
              <tr key={r} className="border-b border-slate-100 dark:border-slate-800/60">
                <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap sticky left-0 bg-white dark:bg-slate-900">
                  {r}
                </td>
                {colLabels.map((c) => {
                  const entry = cellMap.get(`${r}|||${c}`);
                  if (!entry) {
                    return (
                      <td
                        key={c}
                        className="p-1 text-center font-mono tabular-nums text-slate-300 dark:text-slate-700"
                      >
                        <div className="py-2.5 px-2 rounded-xs bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-200 dark:border-slate-800">
                          —
                        </div>
                      </td>
                    );
                  }

                  const ratio = maxVal === minVal ? 0.5 : (entry.value - minVal) / (maxVal - minVal);
                  const bg = interpolateColor(ratio, isDark);
                  const isHighContrastLight = !isDark && ratio > 0.52;
                  const isHighContrastDark = isDark && ratio > 0.65;

                  return (
                    <td key={c} className="p-1">
                      <div
                        onMouseEnter={() =>
                          setHoveredCell({ r, c, value: entry.value, count: entry.count })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        style={{ backgroundColor: bg }}
                        className={`py-2.5 px-2 rounded-xs text-center font-mono tabular-nums font-medium transition-transform duration-100 hover:scale-[1.03] cursor-default ${
                          isHighContrastLight
                            ? 'text-white'
                            : isHighContrastDark
                            ? 'text-slate-950'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatCompactNumber(entry.value)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
