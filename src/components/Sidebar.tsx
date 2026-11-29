import React from 'react';
import {
  BarChart3,
  Database,
  Grid3X3,
  LayoutDashboard,
  LayoutGrid,
  LineChart,
  PieChart,
  ScatterChart,
  Table2,
  X,
} from 'lucide-react';
import { Dataset, VisualizationMode } from '../types/data';

interface SidebarProps {
  datasets: Dataset[];
  activeDatasetId: string;
  onSelectDataset: (id: string) => void;
  activeMode: VisualizationMode;
  onSelectMode: (mode: VisualizationMode) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: VisualizationMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview Grid', icon: LayoutDashboard },
  { id: 'bar', label: 'Bar & Column', icon: BarChart3 },
  { id: 'line', label: 'Line & Area', icon: LineChart },
  { id: 'scatter', label: 'Scatter & Bubble', icon: ScatterChart },
  { id: 'pie', label: 'Pie & Donut', icon: PieChart },
  { id: 'heatmap', label: 'Heatmap Matrix', icon: Grid3X3 },
  { id: 'treemap', label: 'Treemap', icon: LayoutGrid },
  { id: 'table', label: 'Data Grid & Stats', icon: Table2 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  datasets,
  activeDatasetId,
  onSelectDataset,
  activeMode,
  onSelectMode,
  isOpenMobile,
  onCloseMobile,
}) => {
  const sidebarBody = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-64 select-none">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          Lattice
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 flex flex-col gap-7">
        <div>
          <div className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Visualizations
          </div>
          <nav className="flex flex-col gap-0.5" aria-label="Visualization views">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectMode(item.id);
                    onCloseMobile();
                  }}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors text-left whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <div className="px-2.5 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Datasets
          </div>
          <div className="flex flex-col gap-1">
            {datasets.map((ds) => {
              const isSelected = ds.id === activeDatasetId;
              return (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => {
                    onSelectDataset(ds.id);
                    onCloseMobile();
                  }}
                  className={`flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Database
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{ds.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                      {ds.rows.length} rows · {ds.columns.length} cols
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{sidebarBody}</aside>

      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
};
