import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Filter,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { SAMPLE_DATASETS } from './data/sampleDatasets';
import {
  ActiveFilter,
  AggregationType,
  ChartMapping,
  Dataset,
  VisualizationMode,
} from './types/data';
import {
  exportRowsToCSV,
  exportRowsToJSON,
  exportSvgChart,
  getDefaultMapping,
} from './utils/dataParser';
import { Sidebar } from './components/Sidebar';
import { OverviewGrid } from './components/OverviewGrid';
import { BarChartView } from './components/charts/BarChartView';
import { LineAreaChartView } from './components/charts/LineAreaChartView';
import { ScatterBubbleView } from './components/charts/ScatterBubbleView';
import { PieDonutView } from './components/charts/PieDonutView';
import { HeatmapView } from './components/charts/HeatmapView';
import { TreemapView } from './components/charts/TreemapView';
import { DataTableView } from './components/DataTableView';
import { DataImportModal } from './components/DataImportModal';

const MODE_LABELS: Record<VisualizationMode, string> = {
  overview: 'Overview Grid',
  bar: 'Bar & Column',
  line: 'Line & Area',
  scatter: 'Scatter & Bubble',
  pie: 'Pie & Donut',
  heatmap: 'Heatmap Matrix',
  treemap: 'Treemap',
  table: 'Data Grid & Stats',
};

export default function App() {
  const [datasets, setDatasets] = useState<Dataset[]>(SAMPLE_DATASETS);
  const [activeDatasetId, setActiveDatasetId] = useState<string>(SAMPLE_DATASETS[0].id);
  const [activeMode, setActiveMode] = useState<VisualizationMode>('overview');
  const [mappingByDataset, setMappingByDataset] = useState<Record<string, ChartMapping>>(() => {
    const initial: Record<string, ChartMapping> = {};
    for (const ds of SAMPLE_DATASETS) {
      initial[ds.id] = getDefaultMapping(ds.columns);
    }
    return initial;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [showStarterNotice, setShowStarterNotice] = useState(true);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const chartSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) ?? datasets[0],
    [datasets, activeDatasetId]
  );

  const mapping = useMemo(
    () => mappingByDataset[activeDataset.id] ?? getDefaultMapping(activeDataset.columns),
    [mappingByDataset, activeDataset]
  );

  const updateMapping = (patch: Partial<ChartMapping>) => {
    setMappingByDataset((prev) => ({
      ...prev,
      [activeDataset.id]: {
        ...(prev[activeDataset.id] ?? getDefaultMapping(activeDataset.columns)),
        ...patch,
      },
    }));
  };

  const numericColumns = useMemo(
    () => activeDataset.columns.filter((c) => c.type === 'numeric'),
    [activeDataset.columns]
  );
  const dimensionColumns = useMemo(
    () => activeDataset.columns.filter((c) => c.type !== 'numeric'),
    [activeDataset.columns]
  );

  // Filter rows by global search + interactive category filter
  const filteredRows = useMemo(() => {
    let rows = activeDataset.rows;

    if (activeFilter && activeFilter.values.length > 0) {
      const allowed = new Set(activeFilter.values);
      rows = rows.filter((r) => allowed.has(String(r[activeFilter.columnKey] ?? 'Unspecified')));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter((r) =>
        Object.values(r).some((v) => v !== null && v !== undefined && String(v).toLowerCase().includes(q))
      );
    }

    return rows;
  }, [activeDataset.rows, activeFilter, searchQuery]);

  // Distinct values for the quick dimension filter dropdown
  const filterDimensionKey = useMemo(() => {
    return (
      mapping.groupKey ||
      dimensionColumns.find((c) => c.uniqueCount > 1 && c.uniqueCount <= 25)?.key ||
      dimensionColumns[0]?.key ||
      ''
    );
  }, [mapping.groupKey, dimensionColumns]);

  const filterOptions = useMemo(() => {
    if (!filterDimensionKey) return [];
    return Array.from(
      new Set(activeDataset.rows.map((r) => String(r[filterDimensionKey] ?? 'Unspecified')))
    ).slice(0, 30);
  }, [activeDataset.rows, filterDimensionKey]);

  const handleSelectDataset = (id: string) => {
    setActiveDatasetId(id);
    setActiveFilter(null);
    setSearchQuery('');
  };

  const handleImportDataset = (newDs: Dataset) => {
    setDatasets((prev) => [newDs, ...prev]);
    setMappingByDataset((prev) => ({
      ...prev,
      [newDs.id]: getDefaultMapping(newDs.columns),
    }));
    setActiveDatasetId(newDs.id);
    setActiveFilter(null);
    setSearchQuery('');
    setShowStarterNotice(false);
  };

  const handleToggleCategoryFilter = (columnKey: string, value: string) => {
    setActiveFilter((prev) => {
      if (!prev || prev.columnKey !== columnKey) {
        return { columnKey, values: [value] };
      }
      if (prev.values.includes(value)) {
        const remaining = prev.values.filter((v) => v !== value);
        return remaining.length > 0 ? { columnKey, values: remaining } : null;
      }
      return { columnKey, values: [...prev.values, value] };
    });
  };

  const toggleYMetric = (key: string) => {
    const current = mapping.yKeys;
    if (current.includes(key)) {
      if (current.length === 1) return; // keep at least one active metric
      updateMapping({ yKeys: current.filter((k) => k !== key) });
    } else {
      updateMapping({ yKeys: [...current.slice(0, 3), key] });
    }
  };

  const canExportSvg =
    activeMode === 'bar' ||
    activeMode === 'line' ||
    activeMode === 'scatter' ||
    activeMode === 'pie' ||
    activeMode === 'treemap';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        datasets={datasets}
        activeDatasetId={activeDataset.id}
        onSelectDataset={handleSelectDataset}
        activeMode={activeMode}
        onSelectMode={setActiveMode}
        isOpenMobile={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, concise primary controls on right */}
        <header className="h-14 px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                {activeDataset.name}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {MODE_LABELS[activeMode]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsExportOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>

              {isExportOpen && (
                <div
                  onMouseLeave={() => setIsExportOpen(false)}
                  className="absolute right-0 mt-1.5 w-44 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg z-40 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToCSV(filteredRows, activeDataset.columns, activeDataset.name);
                      setIsExportOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Download Filtered CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToJSON(filteredRows, activeDataset.name);
                      setIsExportOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Download Filtered JSON
                  </button>
                  {canExportSvg && (
                    <button
                      type="button"
                      onClick={() => {
                        exportSvgChart(
                          chartSvgRef.current,
                          `${activeDataset.name}_${activeMode}`
                        );
                        setIsExportOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Save Chart as SVG
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Import Data</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto flex flex-col gap-5">
          {showStarterNotice && activeDataset.sourceLabel === 'Starter Dataset' && (
            <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-600 dark:text-slate-300">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Ready for your dataset.
                </span>{' '}
                Paste CSV, TSV, or JSON directly via{' '}
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Import Data
                </button>
                , or share your data in our next message so I can configure it for you.
              </div>
              <button
                type="button"
                onClick={() => setShowStarterNotice(false)}
                aria-label="Dismiss notice"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Dataset Title & Unboxed Metadata Line */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {activeDataset.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{activeDataset.description}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {filteredRows.length.toLocaleString()} of {activeDataset.rows.length.toLocaleString()} rows
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeDataset.sourceLabel}</span>
              </div>
            </div>

            {/* Search & Quick Dimension Filter */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search records..."
                  aria-label="Search records"
                  className="pl-8 pr-3 py-1.5 w-48 sm:w-56 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
                />
              </div>

              {filterDimensionKey && filterOptions.length > 0 && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
                  <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <select
                    aria-label={`Filter by ${filterDimensionKey}`}
                    value={
                      activeFilter?.columnKey === filterDimensionKey && activeFilter.values.length === 1
                        ? activeFilter.values[0]
                        : ''
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) setActiveFilter(null);
                      else setActiveFilter({ columnKey: filterDimensionKey, values: [val] });
                    }}
                    className="bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none pr-1"
                  >
                    <option value="" className="dark:bg-slate-900">
                      All {filterDimensionKey}
                    </option>
                    {filterOptions.map((opt) => (
                      <option key={opt} value={opt} className="dark:bg-slate-900">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(activeFilter || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter(null);
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Field Mapping Workbench Strip */}
          {activeMode !== 'table' && (
            <section
              aria-label="Chart field mapping controls"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs"
            >
              {/* X-Axis / Primary Dimension */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="map-x-axis"
                  className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                >
                  {activeMode === 'scatter'
                    ? 'X Metric'
                    : activeMode === 'heatmap'
                    ? 'Rows'
                    : activeMode === 'pie' || activeMode === 'treemap'
                    ? 'Category'
                    : 'X-Axis'}
                </label>
                <select
                  id="map-x-axis"
                  value={
                    activeMode === 'scatter'
                      ? mapping.yKeys[0] ?? numericColumns[0]?.key ?? ''
                      : mapping.xKey
                  }
                  onChange={(e) => {
                    if (activeMode === 'scatter') {
                      const next = [e.target.value, ...mapping.yKeys.filter((k) => k !== e.target.value)];
                      updateMapping({ yKeys: next.slice(0, 3) });
                    } else {
                      updateMapping({ xKey: e.target.value });
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                >
                  {(activeMode === 'scatter' ? numericColumns : activeDataset.columns).map((col) => (
                    <option key={col.key} value={col.key}>
                      {col.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Secondary Dimension for Heatmap / Group Split */}
              {(activeMode === 'bar' ||
                activeMode === 'line' ||
                activeMode === 'heatmap' ||
                activeMode === 'scatter' ||
                activeMode === 'overview') && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="map-group"
                    className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                  >
                    {activeMode === 'heatmap' ? 'Columns' : 'Group By'}
                  </label>
                  <select
                    id="map-group"
                    value={
                      activeMode === 'heatmap' ? mapping.secondaryGroupKey : mapping.groupKey
                    }
                    onChange={(e) => {
                      if (activeMode === 'heatmap') {
                        updateMapping({ secondaryGroupKey: e.target.value });
                      } else {
                        updateMapping({ groupKey: e.target.value });
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                  >
                    {activeMode !== 'heatmap' && <option value="">None</option>}
                    {dimensionColumns.map((col) => (
                      <option key={col.key} value={col.key}>
                        {col.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Scatter Y Metric & Bubble Size */}
              {activeMode === 'scatter' && numericColumns.length > 1 && (
                <>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="map-scatter-y"
                      className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                    >
                      Y Metric
                    </label>
                    <select
                      id="map-scatter-y"
                      value={mapping.yKeys[1] ?? numericColumns[1]?.key ?? ''}
                      onChange={(e) => {
                        const first = mapping.yKeys[0] ?? numericColumns[0]?.key ?? '';
                        updateMapping({ yKeys: [first, e.target.value] });
                      }}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                    >
                      {numericColumns.map((col) => (
                        <option key={col.key} value={col.key}>
                          {col.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="map-bubble-size"
                      className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                    >
                      Size
                    </label>
                    <select
                      id="map-bubble-size"
                      value={mapping.sizeKey}
                      onChange={(e) => updateMapping({ sizeKey: e.target.value })}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                    >
                      <option value="">Uniform</option>
                      {numericColumns.map((col) => (
                        <option key={col.key} value={col.key}>
                          {col.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Metrics Selector (Multi-toggle for Bar/Line/Overview, Single select for Pie/Heatmap/Treemap) */}
              {activeMode !== 'scatter' && numericColumns.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                    {activeMode === 'pie' || activeMode === 'heatmap' || activeMode === 'treemap'
                      ? 'Value'
                      : 'Metrics'}
                  </span>

                  {activeMode === 'pie' || activeMode === 'heatmap' || activeMode === 'treemap' ? (
                    <select
                      aria-label="Select value metric"
                      value={mapping.yKeys[0] ?? ''}
                      onChange={(e) => updateMapping({ yKeys: [e.target.value] })}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                    >
                      {numericColumns.map((col) => (
                        <option key={col.key} value={col.key}>
                          {col.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1">
                      {numericColumns.map((col) => {
                        const active = mapping.yKeys.includes(col.key);
                        return (
                          <button
                            key={col.key}
                            type="button"
                            onClick={() => toggleYMetric(col.key)}
                            className={`px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100 font-medium'
                                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {col.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Aggregation Selector */}
              {activeMode !== 'scatter' && (
                <div className="flex items-center gap-2 ml-auto">
                  <label
                    htmlFor="map-agg"
                    className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap"
                  >
                    Aggregate
                  </label>
                  <select
                    id="map-agg"
                    value={mapping.aggregation}
                    onChange={(e) =>
                      updateMapping({ aggregation: e.target.value as AggregationType })
                    }
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-medium"
                  >
                    <option value="sum">Sum</option>
                    <option value="avg">Average</option>
                    <option value="count">Count</option>
                    <option value="min">Minimum</option>
                    <option value="max">Maximum</option>
                  </select>
                </div>
              )}
            </section>
          )}

          {/* Active Visualization Canvas */}
          {activeMode === 'overview' && (
            <OverviewGrid
              rows={filteredRows}
              columns={activeDataset.columns}
              mapping={mapping}
              onSwitchMode={setActiveMode}
              onSelectCategory={handleToggleCategoryFilter}
              activeFilterValues={activeFilter?.values ?? []}
            />
          )}

          {activeMode === 'bar' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <BarChartView
                rows={filteredRows}
                columns={activeDataset.columns}
                xKey={mapping.xKey}
                yKeys={mapping.yKeys}
                groupKey={mapping.groupKey}
                aggregation={mapping.aggregation}
                height={440}
                onSelectCategory={handleToggleCategoryFilter}
                activeFilterValues={
                  activeFilter?.columnKey === mapping.xKey ? activeFilter.values : []
                }
                svgRef={chartSvgRef}
              />
            </section>
          )}

          {activeMode === 'line' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <LineAreaChartView
                rows={filteredRows}
                columns={activeDataset.columns}
                xKey={mapping.xKey}
                yKeys={mapping.yKeys}
                groupKey={mapping.groupKey}
                aggregation={mapping.aggregation}
                height={440}
                svgRef={chartSvgRef}
              />
            </section>
          )}

          {activeMode === 'scatter' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <ScatterBubbleView
                rows={filteredRows}
                columns={activeDataset.columns}
                xNumericKey={mapping.yKeys[0] ?? numericColumns[0]?.key ?? ''}
                yNumericKey={mapping.yKeys[1] ?? numericColumns[1]?.key ?? ''}
                sizeKey={mapping.sizeKey}
                colorKey={mapping.groupKey}
                height={440}
                svgRef={chartSvgRef}
              />
            </section>
          )}

          {activeMode === 'pie' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <PieDonutView
                rows={filteredRows}
                dimensionKey={mapping.xKey}
                metricKey={mapping.yKeys[0] ?? numericColumns[0]?.key ?? ''}
                aggregation={mapping.aggregation}
                onSelectCategory={handleToggleCategoryFilter}
                activeFilterValues={
                  activeFilter?.columnKey === mapping.xKey ? activeFilter.values : []
                }
                svgRef={chartSvgRef}
              />
            </section>
          )}

          {activeMode === 'heatmap' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <HeatmapView
                rows={filteredRows}
                rowKey={mapping.xKey}
                colKey={mapping.secondaryGroupKey || mapping.groupKey || mapping.xKey}
                metricKey={mapping.yKeys[0] ?? numericColumns[0]?.key ?? ''}
                aggregation={mapping.aggregation}
                isDark={isDark}
              />
            </section>
          )}

          {activeMode === 'treemap' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
              <TreemapView
                rows={filteredRows}
                dimensionKey={mapping.xKey}
                metricKey={mapping.yKeys[0] ?? numericColumns[0]?.key ?? ''}
                aggregation={mapping.aggregation}
                height={440}
                onSelectCategory={handleToggleCategoryFilter}
                svgRef={chartSvgRef}
              />
            </section>
          )}

          {activeMode === 'table' && (
            <DataTableView rows={filteredRows} columns={activeDataset.columns} />
          )}
        </main>
      </div>

      <DataImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImportDataset}
      />
    </div>
  );
}
