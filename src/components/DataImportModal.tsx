import React, { useState } from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { ColumnType, Dataset } from '../types/data';
import { normalizeRows, parseRawDataInput } from '../utils/dataParser';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (dataset: Dataset) => void;
}

const EXAMPLE_CSV = `date,category,channel,sessions,conversions,revenue
2026-07-01,Electronics,Organic,4120,248,32400
2026-07-01,Apparel,Paid Social,3680,175,14900
2026-07-08,Electronics,Organic,4490,279,36800
2026-07-08,Apparel,Paid Social,3920,198,16750
2026-07-15,Electronics,Email,2150,194,25100
2026-07-15,Home Goods,Direct,2890,162,19400`;

export const DataImportModal: React.FC<DataImportModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const [name, setName] = useState('Custom Dataset');
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [previewDataset, setPreviewDataset] = useState<Dataset | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleParse = (textToParse: string, datasetLabel = name) => {
    const { dataset, error: parseErr } = parseRawDataInput(textToParse, datasetLabel);
    setError(parseErr);
    setPreviewDataset(dataset);
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
    setName(baseName || 'Uploaded Dataset');
    reader.onload = (e) => {
      const content = String(e.target?.result ?? '');
      setRawText(content);
      handleParse(content, baseName || 'Uploaded Dataset');
    };
    reader.readAsText(file);
  };

  const handleTypeChange = (key: string, nextType: ColumnType) => {
    if (!previewDataset) return;
    const updatedCols = previewDataset.columns.map((c) =>
      c.key === key ? { ...c, type: nextType } : c
    );
    const updatedRows = normalizeRows(previewDataset.rows, updatedCols);
    setPreviewDataset({
      ...previewDataset,
      columns: updatedCols,
      rows: updatedRows,
    });
  };

  const handleConfirm = () => {
    if (!previewDataset) {
      const { dataset, error: parseErr } = parseRawDataInput(rawText, name);
      if (parseErr || !dataset) {
        setError(parseErr ?? 'Unable to parse dataset.');
        return;
      }
      onImport(dataset);
      handleResetAndClose();
      return;
    }
    onImport({ ...previewDataset, name: name.trim() || previewDataset.name });
    handleResetAndClose();
  };

  const handleResetAndClose = () => {
    setError(null);
    setPreviewDataset(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Import Data (CSV, TSV, or JSON)
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dataset-name-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Dataset Name
              </label>
              <input
                id="dataset-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Q3 Regional Sales"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) handleFile(file);
              }}
              className={`flex items-center justify-between gap-3 px-4 py-2 rounded-lg border border-dashed transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Upload className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  Drop a .csv, .tsv, or .json file
                </span>
              </div>
              <label className="px-3 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0">
                Choose File
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,.json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="raw-data-textarea"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Paste Table Data or JSON Array
              </label>
              <button
                type="button"
                onClick={() => {
                  setRawText(EXAMPLE_CSV);
                  setName('Commerce Channel Sample');
                  handleParse(EXAMPLE_CSV, 'Commerce Channel Sample');
                }}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Insert Example CSV
              </button>
            </div>
            <textarea
              id="raw-data-textarea"
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (e.target.value.trim()) {
                  handleParse(e.target.value);
                } else {
                  setPreviewDataset(null);
                  setError(null);
                }
              }}
              placeholder="Paste comma-separated (CSV), tab-separated (from Excel/Sheets), or JSON records here..."
              className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {previewDataset && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Detected Schema & Column Types
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {previewDataset.rows.length.toLocaleString()} rows · {previewDataset.columns.length}{' '}
                  columns
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-48 overflow-y-auto">
                {previewDataset.columns.map((col) => (
                  <div
                    key={col.key}
                    className="px-4 py-2 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {col.label}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate font-mono">
                        {col.sampleValues.join(', ') || 'No sample values'}
                      </div>
                    </div>
                    <select
                      value={col.type}
                      onChange={(e) => handleTypeChange(col.key, e.target.value as ColumnType)}
                      aria-label={`Column type for ${col.label}`}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs shrink-0"
                    >
                      <option value="numeric">Numeric</option>
                      <option value="categorical">Category</option>
                      <option value="temporal">Date / Time</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/70 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={handleResetAndClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!rawText.trim() && !previewDataset}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >
            Load Into Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
