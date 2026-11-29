import { DataRow, Dataset } from '../types/data';
import { inferColumns, normalizeRows } from '../utils/dataParser';

function buildDataset(
  id: string,
  name: string,
  description: string,
  sourceLabel: string,
  rawRows: DataRow[]
): Dataset {
  const columns = inferColumns(rawRows);
  const rows = normalizeRows(rawRows, columns);
  return { id, name, description, sourceLabel, columns, rows };
}

const saasRawRows: DataRow[] = [
  { month: '2026-01', region: 'North America', segment: 'Enterprise', revenue: 142000, expenses: 68000, activeUsers: 4820, churnRate: 1.8, nps: 64 },
  { month: '2026-01', region: 'Europe', segment: 'Enterprise', revenue: 98000, expenses: 51000, activeUsers: 3290, churnRate: 2.1, nps: 61 },
  { month: '2026-01', region: 'Asia Pacific', segment: 'Mid-Market', revenue: 64000, expenses: 34000, activeUsers: 2950, churnRate: 2.6, nps: 58 },
  { month: '2026-01', region: 'Latin America', segment: 'Self-Serve', revenue: 31000, expenses: 18500, activeUsers: 2140, churnRate: 3.4, nps: 55 },

  { month: '2026-02', region: 'North America', segment: 'Enterprise', revenue: 151000, expenses: 70200, activeUsers: 5120, churnRate: 1.7, nps: 65 },
  { month: '2026-02', region: 'Europe', segment: 'Enterprise', revenue: 103500, expenses: 52400, activeUsers: 3480, churnRate: 2.0, nps: 62 },
  { month: '2026-02', region: 'Asia Pacific', segment: 'Mid-Market', revenue: 69500, expenses: 35800, activeUsers: 3180, churnRate: 2.4, nps: 60 },
  { month: '2026-02', region: 'Latin America', segment: 'Self-Serve', revenue: 34200, expenses: 19200, activeUsers: 2390, churnRate: 3.2, nps: 56 },

  { month: '2026-03', region: 'North America', segment: 'Enterprise', revenue: 164000, expenses: 73500, activeUsers: 5490, churnRate: 1.5, nps: 67 },
  { month: '2026-03', region: 'Europe', segment: 'Enterprise', revenue: 112000, expenses: 54000, activeUsers: 3740, churnRate: 1.9, nps: 64 },
  { month: '2026-03', region: 'Asia Pacific', segment: 'Mid-Market', revenue: 76000, expenses: 37200, activeUsers: 3520, churnRate: 2.3, nps: 61 },
  { month: '2026-03', region: 'Latin America', segment: 'Self-Serve', revenue: 38900, expenses: 20400, activeUsers: 2680, churnRate: 3.0, nps: 58 },

  { month: '2026-04', region: 'North America', segment: 'Enterprise', revenue: 173500, expenses: 75800, activeUsers: 5840, churnRate: 1.6, nps: 68 },
  { month: '2026-04', region: 'Europe', segment: 'Mid-Market', revenue: 119000, expenses: 56200, activeUsers: 4010, churnRate: 1.8, nps: 65 },
  { month: '2026-04', region: 'Asia Pacific', segment: 'Mid-Market', revenue: 83400, expenses: 39100, activeUsers: 3890, churnRate: 2.1, nps: 63 },
  { month: '2026-04', region: 'Latin America', segment: 'Self-Serve', revenue: 42500, expenses: 21800, activeUsers: 2940, churnRate: 2.9, nps: 59 },

  { month: '2026-05', region: 'North America', segment: 'Enterprise', revenue: 186000, expenses: 79000, activeUsers: 6250, churnRate: 1.4, nps: 70 },
  { month: '2026-05', region: 'Europe', segment: 'Mid-Market', revenue: 127500, expenses: 58900, activeUsers: 4320, churnRate: 1.7, nps: 66 },
  { month: '2026-05', region: 'Asia Pacific', segment: 'Enterprise', revenue: 91200, expenses: 41600, activeUsers: 4280, churnRate: 2.0, nps: 64 },
  { month: '2026-05', region: 'Latin America', segment: 'Self-Serve', revenue: 47800, expenses: 22900, activeUsers: 3250, churnRate: 2.7, nps: 61 },

  { month: '2026-06', region: 'North America', segment: 'Enterprise', revenue: 199500, expenses: 82400, activeUsers: 6710, churnRate: 1.3, nps: 72 },
  { month: '2026-06', region: 'Europe', segment: 'Enterprise', revenue: 136800, expenses: 61000, activeUsers: 4680, churnRate: 1.6, nps: 68 },
  { month: '2026-06', region: 'Asia Pacific', segment: 'Enterprise', revenue: 102000, expenses: 44500, activeUsers: 4740, churnRate: 1.9, nps: 66 },
  { month: '2026-06', region: 'Latin America', segment: 'Mid-Market', revenue: 53400, expenses: 24600, activeUsers: 3610, churnRate: 2.5, nps: 62 },
];

const energyRawRows: DataRow[] = [
  { quarter: '2026-Q1', grid: 'Nordic Grid', source: 'Hydro', outputGWh: 4820, capacityFactor: 74, carbonIntensity: 18, costPerMWh: 34 },
  { quarter: '2026-Q1', grid: 'Nordic Grid', source: 'Wind', outputGWh: 2940, capacityFactor: 46, carbonIntensity: 12, costPerMWh: 39 },
  { quarter: '2026-Q1', grid: 'Nordic Grid', source: 'Nuclear', outputGWh: 3610, capacityFactor: 91, carbonIntensity: 14, costPerMWh: 45 },
  { quarter: '2026-Q1', grid: 'Western EU', source: 'Solar', outputGWh: 1890, capacityFactor: 21, carbonIntensity: 41, costPerMWh: 48 },
  { quarter: '2026-Q1', grid: 'Western EU', source: 'Wind', outputGWh: 3820, capacityFactor: 42, carbonIntensity: 15, costPerMWh: 43 },
  { quarter: '2026-Q1', grid: 'Western EU', source: 'Natural Gas', outputGWh: 4100, capacityFactor: 63, carbonIntensity: 412, costPerMWh: 78 },
  { quarter: '2026-Q1', grid: 'US West', source: 'Solar', outputGWh: 3450, capacityFactor: 29, carbonIntensity: 38, costPerMWh: 37 },
  { quarter: '2026-Q1', grid: 'US West', source: 'Hydro', outputGWh: 2680, capacityFactor: 58, carbonIntensity: 20, costPerMWh: 40 },
  { quarter: '2026-Q1', grid: 'US West', source: 'Natural Gas', outputGWh: 3290, capacityFactor: 57, carbonIntensity: 395, costPerMWh: 69 },

  { quarter: '2026-Q2', grid: 'Nordic Grid', source: 'Hydro', outputGWh: 5190, capacityFactor: 79, carbonIntensity: 17, costPerMWh: 32 },
  { quarter: '2026-Q2', grid: 'Nordic Grid', source: 'Wind', outputGWh: 2710, capacityFactor: 43, carbonIntensity: 12, costPerMWh: 38 },
  { quarter: '2026-Q2', grid: 'Nordic Grid', source: 'Nuclear', outputGWh: 3580, capacityFactor: 89, carbonIntensity: 14, costPerMWh: 45 },
  { quarter: '2026-Q2', grid: 'Western EU', source: 'Solar', outputGWh: 3640, capacityFactor: 34, carbonIntensity: 39, costPerMWh: 42 },
  { quarter: '2026-Q2', grid: 'Western EU', source: 'Wind', outputGWh: 3490, capacityFactor: 39, carbonIntensity: 15, costPerMWh: 44 },
  { quarter: '2026-Q2', grid: 'Western EU', source: 'Natural Gas', outputGWh: 3120, capacityFactor: 51, carbonIntensity: 405, costPerMWh: 74 },
  { quarter: '2026-Q2', grid: 'US West', source: 'Solar', outputGWh: 4720, capacityFactor: 38, carbonIntensity: 36, costPerMWh: 33 },
  { quarter: '2026-Q2', grid: 'US West', source: 'Hydro', outputGWh: 3150, capacityFactor: 64, carbonIntensity: 19, costPerMWh: 38 },
  { quarter: '2026-Q2', grid: 'US West', source: 'Natural Gas', outputGWh: 2840, capacityFactor: 49, carbonIntensity: 390, costPerMWh: 66 },

  { quarter: '2026-Q3', grid: 'Nordic Grid', source: 'Hydro', outputGWh: 5410, capacityFactor: 82, carbonIntensity: 16, costPerMWh: 31 },
  { quarter: '2026-Q3', grid: 'Nordic Grid', source: 'Wind', outputGWh: 3180, capacityFactor: 49, carbonIntensity: 11, costPerMWh: 37 },
  { quarter: '2026-Q3', grid: 'Nordic Grid', source: 'Nuclear', outputGWh: 3620, capacityFactor: 92, carbonIntensity: 13, costPerMWh: 44 },
  { quarter: '2026-Q3', grid: 'Western EU', source: 'Solar', outputGWh: 4120, capacityFactor: 37, carbonIntensity: 38, costPerMWh: 40 },
  { quarter: '2026-Q3', grid: 'Western EU', source: 'Wind', outputGWh: 3310, capacityFactor: 37, carbonIntensity: 15, costPerMWh: 43 },
  { quarter: '2026-Q3', grid: 'Western EU', source: 'Natural Gas', outputGWh: 2890, capacityFactor: 47, carbonIntensity: 401, costPerMWh: 72 },
  { quarter: '2026-Q3', grid: 'US West', source: 'Solar', outputGWh: 5210, capacityFactor: 41, carbonIntensity: 35, costPerMWh: 31 },
  { quarter: '2026-Q3', grid: 'US West', source: 'Hydro', outputGWh: 2940, capacityFactor: 60, carbonIntensity: 20, costPerMWh: 39 },
  { quarter: '2026-Q3', grid: 'US West', source: 'Natural Gas', outputGWh: 2960, capacityFactor: 52, carbonIntensity: 392, costPerMWh: 67 },
];

const experimentsRawRows: DataRow[] = [
  { cohort: 'Week 01', channel: 'Organic Search', device: 'Desktop', visitors: 18400, conversions: 1120, avgOrderValue: 118, latencyMs: 142 },
  { cohort: 'Week 01', channel: 'Organic Search', device: 'Mobile', visitors: 22600, conversions: 980, avgOrderValue: 94, latencyMs: 198 },
  { cohort: 'Week 01', channel: 'Paid Social', device: 'Mobile', visitors: 15900, conversions: 610, avgOrderValue: 82, latencyMs: 215 },
  { cohort: 'Week 01', channel: 'Direct', device: 'Desktop', visitors: 11200, conversions: 890, avgOrderValue: 134, latencyMs: 128 },
  { cohort: 'Week 01', channel: 'Email', device: 'Desktop', visitors: 6800, conversions: 640, avgOrderValue: 126, latencyMs: 135 },

  { cohort: 'Week 02', channel: 'Organic Search', device: 'Desktop', visitors: 19200, conversions: 1210, avgOrderValue: 121, latencyMs: 139 },
  { cohort: 'Week 02', channel: 'Organic Search', device: 'Mobile', visitors: 24100, conversions: 1090, avgOrderValue: 97, latencyMs: 190 },
  { cohort: 'Week 02', channel: 'Paid Social', device: 'Mobile', visitors: 17300, conversions: 710, avgOrderValue: 85, latencyMs: 208 },
  { cohort: 'Week 02', channel: 'Direct', device: 'Desktop', visitors: 11800, conversions: 950, avgOrderValue: 138, latencyMs: 124 },
  { cohort: 'Week 02', channel: 'Email', device: 'Desktop', visitors: 7200, conversions: 705, avgOrderValue: 129, latencyMs: 131 },

  { cohort: 'Week 03', channel: 'Organic Search', device: 'Desktop', visitors: 20500, conversions: 1340, avgOrderValue: 125, latencyMs: 133 },
  { cohort: 'Week 03', channel: 'Organic Search', device: 'Mobile', visitors: 25800, conversions: 1210, avgOrderValue: 99, latencyMs: 184 },
  { cohort: 'Week 03', channel: 'Paid Social', device: 'Mobile', visitors: 18400, conversions: 790, avgOrderValue: 88, latencyMs: 202 },
  { cohort: 'Week 03', channel: 'Direct', device: 'Desktop', visitors: 12400, conversions: 1020, avgOrderValue: 141, latencyMs: 121 },
  { cohort: 'Week 03', channel: 'Email', device: 'Desktop', visitors: 7900, conversions: 780, avgOrderValue: 132, latencyMs: 129 },

  { cohort: 'Week 04', channel: 'Organic Search', device: 'Desktop', visitors: 21900, conversions: 1480, avgOrderValue: 128, latencyMs: 129 },
  { cohort: 'Week 04', channel: 'Organic Search', device: 'Mobile', visitors: 27400, conversions: 1350, avgOrderValue: 103, latencyMs: 176 },
  { cohort: 'Week 04', channel: 'Paid Social', device: 'Mobile', visitors: 19600, conversions: 870, avgOrderValue: 91, latencyMs: 194 },
  { cohort: 'Week 04', channel: 'Direct', device: 'Desktop', visitors: 13100, conversions: 1110, avgOrderValue: 145, latencyMs: 118 },
  { cohort: 'Week 04', channel: 'Email', device: 'Desktop', visitors: 8400, conversions: 845, avgOrderValue: 136, latencyMs: 125 },
];

export const SAMPLE_DATASETS: Dataset[] = [
  buildDataset(
    'sample-saas',
    'Regional SaaS Operations',
    'Monthly revenue, operating expenses, active users, churn rate, and NPS across regions',
    'Starter Dataset',
    saasRawRows
  ),
  buildDataset(
    'sample-energy',
    'Grid Energy Generation Mix',
    'Quarterly clean and conventional generation output, capacity factor, and cost by grid',
    'Starter Dataset',
    energyRawRows
  ),
  buildDataset(
    'sample-funnel',
    'Acquisition & Conversion Cohorts',
    'Weekly visitor volume, conversions, order value, and page latency across channels',
    'Starter Dataset',
    experimentsRawRows
  ),
];
