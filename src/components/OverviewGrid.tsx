import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { ChartMapping, ColumnSchema, DataRow, VisualizationMode } from '../types/data';
import { computeNumericStats, formatCompactNumber, formatExactNumber } from '../utils/dataParser';
import { LineAreaChartView } from './charts/LineAreaChartView';
import { BarChartView } from './charts/BarChartView';
import { PieDonutView } from './charts/PieDonutView';
import { ScatterBubbleView } from './charts/ScatterBubbleView';

interface OverviewGridProps {
  rows: DataRow[];
  columns: ColumnSchema[];
  mapping: ChartMapping;
  onSwitchMode: (mode: VisualizationMode) => void;
  onSelectCategory: (columnKey: string, value: string) => void;
  activeFilterValues: string[];
}

export const OverviewGrid: React.FC<OverviewGridProps> = ({
  rows,
  columns,
  mapping,
  onSwitchMode,
  onSelectCategory,
  activeFilterValues,
}) => {
  const numericCols = useMemo(() => columns.filter((c) => c.type === 'numeric'), [columns]);
  const categoricalCols = useMemo(
    () => columns.filter((c) => c.type === 'categorical' || c.type === 'temporal'),
    [columns]
  );

  const stats = useMemo(() => computeNumericStats(rows, columns), [rows, columns]);

  const primaryMetric = mapping.yKeys[0] ?? numericCols[0]?.key ?? '';
  const secondaryMetric = mapping.yKeys[1] ?? numericCols[1]?.key ?? primaryMetric;
  const breakdownDim =
    mapping.groupKey ||
    categoricalCols.find((c) => c.key !== mapping.xKey)?.key ||
    mapping.xKey;

  const labelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const col of columns) m.set(col.key, col.label);
    return m;
  }, [columns]);

  return (
    <div className="flex flex-col gap-6">
      {/* Dynamic KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Filtered Records</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {rows.length.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {columns.length} schema fields
          </div>
        </div>

        {stats.slice(0, 3).map((st) => (
          <div
            key={st.key}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {st.label} ({mapping.aggregation === 'avg' ? 'Avg' : 'Total'})
            </div>
            <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatCompactNumber(mapping.aggregation === 'avg' ? st.mean : st.sum)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Range {formatCompactNumber(st.min)} – {formatCompactNumber(st.max)} · Mean{' '}
              {formatExactNumber(st.mean)}
            </div>
          </div>
        ))}
      </div>

      {/* Synchronized 2x2 Multi-Chart Canvas */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {labelMap.get(primaryMetric) ?? 'Trend'} Over {labelMap.get(mapping.xKey) ?? 'Sequence'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sequential line & area progression
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchMode('line')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Expand</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <LineAreaChartView
            rows={rows}
            columns={columns}
            xKey={mapping.xKey}
            yKeys={mapping.yKeys}
            groupKey={mapping.groupKey}
            aggregation={mapping.aggregation}
            height={260}
            compact
          />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {labelMap.get(primaryMetric) ?? 'Value'} by {labelMap.get(breakdownDim) ?? 'Category'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any bar to cross-filter the dashboard
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchMode('bar')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Expand</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <BarChartView
            rows={rows}
            columns={columns}
            xKey={breakdownDim}
            yKeys={primaryMetric ? [primaryMetric] : []}
            aggregation={mapping.aggregation}
            height={260}
            compact
            onSelectCategory={onSelectCategory}
            activeFilterValues={activeFilterValues}
          />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                Share by {labelMap.get(breakdownDim) ?? 'Category'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proportional contribution breakdown
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchMode('pie')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Expand</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <PieDonutView
            rows={rows}
            dimensionKey={breakdownDim}
            metricKey={primaryMetric}
            aggregation={mapping.aggregation}
            compact
            onSelectCategory={onSelectCategory}
            activeFilterValues={activeFilterValues}
          />
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {labelMap.get(primaryMetric) ?? 'X'} vs. {labelMap.get(secondaryMetric) ?? 'Y'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Correlation & distribution scatter
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchMode('scatter')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Expand</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <ScatterBubbleView
            rows={rows}
            columns={columns}
            xNumericKey={primaryMetric}
            yNumericKey={secondaryMetric}
            sizeKey={mapping.sizeKey}
            colorKey={breakdownDim}
            height={250}
            compact
          />
        </section>
      </div>
    </div>
  );
};
