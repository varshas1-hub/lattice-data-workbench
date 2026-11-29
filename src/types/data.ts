export type ColumnType = 'numeric' | 'categorical' | 'temporal';

export interface ColumnSchema {
  key: string;
  label: string;
  type: ColumnType;
  uniqueCount: number;
  nullCount: number;
  sampleValues: (string | number)[];
}

export type DataRow = Record<string, string | number | boolean | null>;

export interface Dataset {
  id: string;
  name: string;
  description: string;
  sourceLabel: string;
  columns: ColumnSchema[];
  rows: DataRow[];
}

export type VisualizationMode =
  | 'overview'
  | 'bar'
  | 'line'
  | 'scatter'
  | 'pie'
  | 'heatmap'
  | 'treemap'
  | 'table';

export type AggregationType = 'sum' | 'avg' | 'count' | 'min' | 'max';

export interface ChartMapping {
  xKey: string;
  yKeys: string[];
  groupKey: string;
  secondaryGroupKey: string;
  sizeKey: string;
  aggregation: AggregationType;
}

export interface NumericStats {
  key: string;
  label: string;
  count: number;
  missing: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
}

export interface ActiveFilter {
  columnKey: string;
  values: string[];
}
