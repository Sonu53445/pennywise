'use client';

import React, { useState, useRef } from 'react';
import { X, Upload, Sparkles, Check, AlertTriangle, Loader2, FileSpreadsheet } from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { ParsedCsvRow, parseAndEnrichCsv } from '@/lib/automation/csv-import';
import { formatINR } from '@/lib/utils/currency';

const SAMPLE_BANK_CSV = `Date,Description,Type,Amount,Method
2026-12-06,UPI/Swiggy Order #8921,Expense,220,UPI
2026-12-06,DMRC Metro Card Recharge,Expense,100,UPI
2026-12-05,Freelance UI Bugfix Payment,Income,1500,Net Banking
2026-12-04,Campus Bookstore Lab Manuals,Expense,340,UPI`;

export function CsvImportModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { transactions, budget, categoryBudgets, categories, addBatchTransactions, profile } = useData();
  const [csvText, setCsvText] = useState('');
  const [rows, setRows] = useState<ParsedCsvRow[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const analyzeCsv = async (textToAnalyze: string) => {
    if (!textToAnalyze.trim()) {
      setErrorMsg('Please upload a CSV file or paste CSV lines.');
      return;
    }
    setIsAnalyzing(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/ai/enrich-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: textToAnalyze,
          transactions: transactions.slice(0, 80),
          budget,
          categoryBudgets,
          categories,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.rows)) {
          setRows(json.rows);
          if (json.rows.length === 0) setErrorMsg('No valid transaction rows detected in CSV.');
          setIsAnalyzing(false);
          return;
        }
      }

      const localRows = parseAndEnrichCsv(textToAnalyze, {
        existingTransactions: transactions,
        budget,
        categoryBudgets,
        categories,
      });
      setRows(localRows);
      if (localRows.length === 0) setErrorMsg('No valid transaction rows detected in CSV.');
    } catch {
      const localRows = parseAndEnrichCsv(textToAnalyze, {
        existingTransactions: transactions,
        budget,
        categoryBudgets,
        categories,
      });
      setRows(localRows);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target?.result || '');
      setCsvText(text);
      void analyzeCsv(text);
    };
    reader.readAsText(file);
  };

  const toggleRow = (rowIndex: number) => {
    setRows((prev) =>
      prev.map((r) => (r.rowIndex === rowIndex ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateRowCategory = (rowIndex: number, catName: string) => {
    const match = categories.find((c) => c.name === catName);
    setRows((prev) =>
      prev.map((r) =>
        r.rowIndex === rowIndex
          ? {
              ...r,
              category_name: catName,
              category_icon: match?.icon || r.category_icon,
              category_color: match?.color || r.category_color,
            }
          : r
      )
    );
  };

  const handleImportSelected = async () => {
    const selected = rows.filter((r) => r.selected);
    if (selected.length === 0) return;

    setIsImporting(true);
    try {
      await addBatchTransactions(
        selected.map((r) => ({
          user_id: profile.id || 'student-demo-user',
          type: r.type,
          amount: r.amount,
          category_name: r.category_name,
          category_icon: r.category_icon,
          category_color: r.category_color,
          payment_method: r.payment_method,
          date: r.date,
          merchant: r.merchant,
          description: r.description,
        }))
      );
      setRows([]);
      setCsvText('');
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
              Smart CSV Bank / UPI Statement Import
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload CSV File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCsvText(SAMPLE_BANK_CSV);
                  void analyzeCsv(SAMPLE_BANK_CSV);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Load Sample CSV
              </button>
            </div>

            {csvText && (
              <button
                type="button"
                onClick={() => void analyzeCsv(csvText)}
                disabled={isAnalyzing}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Analyze & Detect Duplicates</span>
              </button>
            )}
          </div>

          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV rows with Date, Description, Amount (or Debit/Credit)..."
            className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
              {errorMsg}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
                <span>AI Enriched Preview ({rows.length} rows)</span>
                <span className="text-emerald-600">{selectedCount} selected to import</span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {rows.map((r) => (
                  <div
                    key={r.rowIndex}
                    className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      r.duplicateCheck.isDuplicate
                        ? 'bg-amber-50/70 dark:bg-amber-950/20'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={() => toggleRow(r.rowIndex)}
                        className="mt-1 accent-emerald-600"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {r.merchant || r.description}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {r.date} · {r.payment_method}
                        </p>
                        {r.duplicateCheck.isDuplicate && (
                          <p className="text-[10px] text-amber-700 dark:text-amber-300 flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{r.duplicateCheck.reason}</span>
                          </p>
                        )}
                      </div>
                    </label>

                    <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                      <select
                        value={r.category_name}
                        onChange={(e) => updateRowCategory(r.rowIndex, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                      >
                        {categories
                          .filter((c) => c.type === r.type)
                          .map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                      </select>

                      <span
                        className={`font-bold text-xs min-w-[70px] text-right ${
                          r.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {r.type === 'income' ? '+' : '-'}
                        {formatINR(r.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedCount === 0 || isImporting}
            onClick={handleImportSelected}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {isImporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>Confirm & Import ({selectedCount})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
