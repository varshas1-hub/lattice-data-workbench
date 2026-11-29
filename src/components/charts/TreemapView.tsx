import React, { useMemo, useState } from 'react';
import { AggregationType, DataRow } from '../../types/data';
import {
  aggregateValues,
  formatCompactNumber,
  formatExactNumber,
  parseNumericValue,
} from '../../utils/dataParser';
import { useContainerSize } from '../../hooks/useContainerSize';
import { getSeriesColor } from './ChartPalette';

interface TreemapViewProps {
  rows: DataRow[];
  dimensionKey: string;
  metricKey: string;
  aggregation: AggregationType;
  height?: number;
  onSelectCategory?: (columnKey: string, value: string) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

interface TreemapNode {
  label: string;
  value: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

function layoutStrip(
  items: { label: string; value: number; color: string }[],
  x: number,
  y: number,
  w: number,
  h: number
): TreemapNode[] {
  if (items.length === 0 || w <= 0 || h <= 0) return [];
  if (items.length === 1) {
    return [{ ...items[0], x, y, w, h }];
  }

  const total = items.reduce((acc, item) => acc + item.value, 0);
  if (total <= 0) return [];

  // Binary recursive area partition along the longer edge
  let halfSum = 0;
  let splitIdx = 1;
  for (let i = 0; i < items.length - 1; i++) {
    halfSum += items[i].value;
    if (halfSum >= total * 0.45) {
      splitIdx = i + 1;
      break;
    }
  }

  const first = items.slice(0, splitIdx);
  const second = items.slice(splitIdx);
  const firstRatio = first.reduce((acc, it) => acc + it.value, 0) / total;

  if (w >= h) {
    const w1 = w * firstRatio;
    return [
      ...layoutStrip(first, x, y, w1, h),
      ...layoutStrip(second, x + w1, y, w - w1, h),
    ];
  } else {
    const h1 = h * firstRatio;
    return [
      ...layoutStrip(first, x, y, w, h1),
      ...layoutStrip(second, x, y + h1, w, h - h1),
    ];
  }
}

export const TreemapView: React.FC<TreemapViewProps> = ({
  rows,
  dimensionKey,
  metricKey,
  aggregation,
  height = 420,
  onSelectCategory,
  svgRef,
}) => {
  const { containerRef, width } = useContainerSize(height);
  const [hovered, setHovered] = useState<TreemapNode | null>(null);

  const { items, total } = useMemo(() => {
    if (!dimensionKey || rows.length === 0) return { items: [], total: 0 };
    const grouped = new Map<string, number[]>();

    for (const row of rows) {
      const label = String(row[dimensionKey] ?? 'Unspecified');
      if (!grouped.has(label)) grouped.set(label, []);
      const val = metricKey ? parseNumericValue(row[metricKey]) : 1;
      if (val !== null) grouped.get(label)!.push(val);
    }

    const sorted = Array.from(grouped.entries())
      .map(([label, arr]) => ({
        label,
        value: Math.max(0, aggregateValues(arr, metricKey ? aggregation : 'count')),
      }))
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 20)
      .map((item, idx) => ({ ...item, color: getSeriesColor(idx) }));

    const sum = sorted.reduce((acc, it) => acc + it.value, 0);
    return { items: sorted, total: sum };
  }, [rows, dimensionKey, metricKey, aggregation]);

  const nodes = useMemo(() => {
    return layoutStrip(items, 0, 0, width, height);
  }, [items, width, height]);

  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-slate-500 dark:text-slate-400">
        No positive values available to construct a treemap.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full" style={{ height }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="select-none rounded-lg overflow-hidden"
        role="img"
        aria-label="Proportional treemap visualization"
      >
        {nodes.map((node) => {
          const pad = 2;
          const rw = Math.max(0, node.w - pad * 2);
          const rh = Math.max(0, node.h - pad * 2);
          const share = total > 0 ? ((node.value / total) * 100).toFixed(1) : '0.0';
          const showLabel = rw > 68 && rh > 38;
          const showValue = rw > 80 && rh > 54;

          return (
            <g
              key={node.label}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(node)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectCategory?.(dimensionKey, node.label)}
            >
              <rect
                x={node.x + pad}
                y={node.y + pad}
                width={rw}
                height={rh}
                rx={4}
                fill={node.color}
                fillOpacity={hovered?.label === node.label ? 0.95 : 0.84}
                className="transition-opacity duration-150"
              />
              {showLabel && (
                <text
                  x={node.x + pad + 10}
                  y={node.y + pad + 22}
                  className="fill-white text-xs font-semibold pointer-events-none"
                >
                  {node.label.length > Math.floor(rw / 8)
                    ? `${node.label.slice(0, Math.max(4, Math.floor(rw / 8) - 1))}…`
                    : node.label}
                </text>
              )}
              {showValue && (
                <text
                  x={node.x + pad + 10}
                  y={node.y + pad + 40}
                  className="fill-white/85 text-[11px] font-mono tabular-nums pointer-events-none"
                >
                  {formatCompactNumber(node.value)} · {share}%
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs shadow-lg border border-slate-700/60"
          style={{
            left: Math.min(Math.max(12, hovered.x + 12), width - 190),
            top: Math.max(8, hovered.y + 12),
          }}
        >
          <div className="font-medium text-slate-200">{hovered.label}</div>
          <div className="flex items-center justify-between gap-4 mt-0.5 font-mono tabular-nums">
            <span className="text-slate-400">
              {total > 0 ? `${((hovered.value / total) * 100).toFixed(1)}%` : '0%'}
            </span>
            <span className="font-semibold">{formatExactNumber(hovered.value)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
