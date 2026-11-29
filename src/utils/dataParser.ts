import {
  AggregationType,
  ChartMapping,
  ColumnSchema,
  ColumnType,
  DataRow,
  Dataset,
  NumericStats,
} from '../types/data';

export function parseNumericValue(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'n/a') {
    return null;
  }
  // Strip currency symbols, commas, percent signs, spaces
  const cleaned = str.replace(/[$€£¥,\s%]/g, '');
  if (!/^-?\d*\.?\d+(?:[eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function isLikelyTemporal(values: unknown[]): boolean {
  const nonEmpty = values
    .map((v) => (v === null || v === undefined ? '' : String(v).trim()))
    .filter(Boolean);
  if (nonEmpty.length === 0) return false;

  const sample = nonEmpty.slice(0, 30);
  const temporalMatches = sample.filter((s) => {
    // ISO date, YYYY-MM, YYYY-Q1, Jan 2026, Q1 2026, MM/DD/YYYY
    if (/^\d{4}[-/](0?[1-9]|1[0-2])([- /](0?[1-9]|[12]\d|3[01]))?$/.test(s)) return true;
    if (/^\d{4}[- ]?Q[1-4]$/i.test(s) || /^Q[1-4][- ]?\d{4}$/i.test(s)) return true;
    if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,-]*(\d{2,4})?$/i.test(s)) return true;
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return true;
    return false;
  });

  return temporalMatches.length / sample.length >= 0.7;
}

export function inferColumns(rows: DataRow[], explicitKeys?: string[]): ColumnSchema[] {
  if (rows.length === 0) return [];
  const keySet = new Set<string>(explicitKeys ?? []);
  if (!explicitKeys) {
    for (const row of rows.slice(0, 100)) {
      Object.keys(row).forEach((k) => keySet.add(k));
    }
  }

  return Array.from(keySet).map((key) => {
    const rawValues = rows.map((r) => r[key]);
    const nonNull = rawValues.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    const nullCount = rawValues.length - nonNull.length;
    const uniqueValues = new Set(nonNull.map((v) => String(v)));

    let numericCount = 0;
    for (const v of nonNull.slice(0, 100)) {
      if (parseNumericValue(v) !== null) numericCount++;
    }

    const sampleCount = Math.min(nonNull.length, 100);
    let type: ColumnType = 'categorical';

    // Treat 4-digit year columns or date-formatted strings carefully
    const lowerKey = key.toLowerCase();
    const isTemporalName =
      lowerKey.includes('date') ||
      lowerKey.includes('month') ||
      lowerKey.includes('quarter') ||
      lowerKey.includes('year') ||
      lowerKey.includes('time') ||
      lowerKey === 'day' ||
      lowerKey === 'period';

    if (sampleCount > 0 && isLikelyTemporal(nonNull)) {
      type = 'temporal';
    } else if (sampleCount > 0 && numericCount / sampleCount >= 0.85) {
      // If column name explicitly says year and values are integers 1900-2100
      if (
        lowerKey === 'year' &&
        nonNull.every((v) => {
          const n = parseNumericValue(v);
          return n !== null && Number.isInteger(n) && n >= 1900 && n <= 2100;
        })
      ) {
        type = 'temporal';
      } else {
        type = 'numeric';
      }
    } else if (isTemporalName && uniqueValues.size >= 3) {
      type = 'temporal';
    }

    return {
      key,
      label: formatColumnLabel(key),
      type,
      uniqueCount: uniqueValues.size,
      nullCount,
      sampleValues: nonNull.slice(0, 4).map((v) => (typeof v === 'boolean' ? String(v) : (v as string | number))),
    };
  });
}

export function formatColumnLabel(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function normalizeRows(rows: DataRow[], columns: ColumnSchema[]): DataRow[] {
  const numericKeys = new Set(columns.filter((c) => c.type === 'numeric').map((c) => c.key));
  return rows.map((row) => {
    const out: DataRow = {};
    for (const col of columns) {
      const val = row[col.key];
      if (numericKeys.has(col.key)) {
        const parsed = parseNumericValue(val);
        out[col.key] = parsed;
      } else if (val === undefined || val === null) {
        out[col.key] = null;
      } else {
        out[col.key] = String(val).trim();
      }
    }
    return out;
  });
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): string {
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let maxCount = 0;
  for (const delim of candidates) {
    const parts = splitDelimitedLine(headerLine, delim);
    if (parts.length > maxCount) {
      maxCount = parts.length;
      best = delim;
    }
  }
  return best;
}

export function parseRawDataInput(
  rawText: string,
  datasetName = 'Custom Dataset'
): { dataset: Dataset | null; error: string | null } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { dataset: null, error: 'Please paste CSV, TSV, or JSON data to parse.' };
  }

  // Attempt JSON first if starts with [ or {
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      let rowsArray: Record<string, unknown>[] = [];
      if (Array.isArray(parsed)) {
        rowsArray = parsed.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
      } else if (parsed && typeof parsed === 'object') {
        // Check if object wraps an array like { data: [...] } or { rows: [...] }
        const firstArray = Object.values(parsed).find((v) => Array.isArray(v));
        if (Array.isArray(firstArray)) {
          rowsArray = firstArray.filter((item) => item && typeof item === 'object');
        } else {
          rowsArray = [parsed as Record<string, unknown>];
        }
      }

      if (rowsArray.length === 0) {
        return { dataset: null, error: 'JSON parsed successfully, but no object records were found.' };
      }

      const rawRows: DataRow[] = rowsArray.map((obj) => {
        const flat: DataRow = {};
        for (const [k, v] of Object.entries(obj)) {
          if (v === null || v === undefined) {
            flat[k] = null;
          } else if (typeof v === 'object') {
            flat[k] = JSON.stringify(v);
          } else {
            flat[k] = v as string | number | boolean;
          }
        }
        return flat;
      });

      const columns = inferColumns(rawRows);
      const rows = normalizeRows(rawRows, columns);

      return {
        dataset: {
          id: `custom-${Date.now()}`,
          name: datasetName.trim() || 'Custom Dataset',
          description: `${rows.length.toLocaleString()} records across ${columns.length} fields`,
          sourceLabel: 'Imported JSON',
          columns,
          rows,
        },
        error: null,
      };
    } catch {
      return { dataset: null, error: 'Invalid JSON syntax. Please check brackets and quotes.' };
    }
  }

  // Parse delimited CSV / TSV
  const lines = trimmed
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      dataset: null,
      error: 'Delimited data needs at least a header row and one data row.',
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = splitDelimitedLine(lines[0], delimiter);
  const headers = rawHeaders.map((h, idx) => h || `Column_${idx + 1}`);

  // Deduplicate header keys if needed
  const seen = new Map<string, number>();
  const uniqueHeaders = headers.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rawRows: DataRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i], delimiter);
    if (cells.length === 1 && cells[0] === '') continue;
    const row: DataRow = {};
    uniqueHeaders.forEach((key, idx) => {
      row[key] = cells[idx] !== undefined && cells[idx] !== '' ? cells[idx] : null;
    });
    rawRows.push(row);
  }

  if (rawRows.length === 0) {
    return { dataset: null, error: 'No data rows could be extracted below the header row.' };
  }

  const columns = inferColumns(rawRows, uniqueHeaders);
  const rows = normalizeRows(rawRows, columns);

  return {
    dataset: {
      id: `custom-${Date.now()}`,
      name: datasetName.trim() || 'Custom Dataset',
      description: `${rows.length.toLocaleString()} records across ${columns.length} fields`,
      sourceLabel: delimiter === '\t' ? 'Imported TSV' : 'Imported CSV',
      columns,
      rows,
    },
    error: null,
  };
}

export function getDefaultMapping(columns: ColumnSchema[]): ChartMapping {
  const temporal = columns.find((c) => c.type === 'temporal');
  const categoricals = columns.filter((c) => c.type === 'categorical');
  const numerics = columns.filter((c) => c.type === 'numeric');

  const xKey = temporal?.key ?? categoricals[0]?.key ?? columns[0]?.key ?? '';
  const yKeys = numerics.length > 0 ? numerics.slice(0, 2).map((c) => c.key) : [];
  const groupKey =
    categoricals.find((c) => c.key !== xKey && c.uniqueCount <= 12)?.key ??
    categoricals.find((c) => c.key !== xKey)?.key ??
    '';
  const secondaryGroupKey =
    categoricals.find((c) => c.key !== xKey && c.key !== groupKey)?.key ??
    groupKey ??
    '';
  const sizeKey = numerics[2]?.key ?? numerics[1]?.key ?? numerics[0]?.key ?? '';

  return {
    xKey,
    yKeys,
    groupKey,
    secondaryGroupKey,
    sizeKey,
    aggregation: 'sum',
  };
}

export function aggregateValues(values: number[], mode: AggregationType): number {
  if (mode === 'count') return values.length;
  if (values.length === 0) return 0;
  switch (mode) {
    case 'sum':
      return values.reduce((acc, v) => acc + v, 0);
    case 'avg':
      return values.reduce((acc, v) => acc + v, 0) / values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
  }
}

export function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  if (Number.isInteger(val)) return val.toLocaleString();
  if (abs < 10) return val.toFixed(2);
  return val.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export function formatExactNumber(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Number.isInteger(val)) return val.toLocaleString();
  return val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function computeNumericStats(rows: DataRow[], columns: ColumnSchema[]): NumericStats[] {
  return columns
    .filter((c) => c.type === 'numeric')
    .map((col) => {
      const nums: number[] = [];
      let missing = 0;
      for (const row of rows) {
        const v = parseNumericValue(row[col.key]);
        if (v === null) missing++;
        else nums.push(v);
      }

      if (nums.length === 0) {
        return {
          key: col.key,
          label: col.label,
          count: 0,
          missing,
          sum: 0,
          mean: 0,
          median: 0,
          min: 0,
          max: 0,
          stdDev: 0,
        };
      }

      const sorted = [...nums].sort((a, b) => a - b);
      const sum = nums.reduce((a, b) => a + b, 0);
      const mean = sum / nums.length;
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance = nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / nums.length;

      return {
        key: col.key,
        label: col.label,
        count: nums.length,
        missing,
        sum,
        mean,
        median,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        stdDev: Math.sqrt(variance),
      };
    });
}

export function computeLinearRegression(points: { x: number; y: number }[]): {
  slope: number;
  intercept: number;
  rSquared: number;
} | null {
  if (points.length < 2) return null;
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumXX += p.x * p.x;
  }

  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-12) return null;

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.x + intercept;
    ssTot += (p.y - meanY) ** 2;
    ssRes += (p.y - pred) ** 2;
  }

  const rSquared = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  return { slope, intercept, rSquared };
}

export function exportRowsToCSV(rows: DataRow[], columns: ColumnSchema[], filename: string): void {
  const escape = (val: unknown) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const header = columns.map((c) => escape(c.key)).join(',');
  const body = rows.map((r) => columns.map((c) => escape(r[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${filename.replace(/\s+/g, '_').toLowerCase()}.csv`);
}

export function exportRowsToJSON(rows: DataRow[], filename: string): void {
  const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${filename.replace(/\s+/g, '_').toLowerCase()}.json`);
}

export function exportSvgChart(svgElement: SVGSVGElement | null, filename: string): void {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgElement);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${filename.replace(/\s+/g, '_').toLowerCase()}.svg`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
