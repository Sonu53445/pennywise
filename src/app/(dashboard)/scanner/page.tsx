'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useData } from '@/components/providers/DataProvider';
import {
  Scan,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Check,
  Sparkles,
  Info,
  RefreshCw,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { formatINR } from '@/lib/utils/currency';
import { PaymentMethod } from '@/lib/types/models';
import { getTodayDateString } from '@/lib/utils/dates';
import { computeBudgetImpact, detectDuplicateTransaction } from '@/lib/automation/expense-pipeline';

interface ExtractedData {
  merchant: string;
  amount: number | null;
  date: string;
  currency?: string;
  category: string;
  payment_method?: PaymentMethod;
  confidence: number | null;
  items?: string[];
  candidateAmounts?: number[];
  uncertainFields?: string[];
  warnings?: string[];
  summary?: string;
}

export default function ReceiptScannerPage() {
  const {
    addTransaction,
    categories,
    transactions,
    budget,
    categoryBudgets,
    recordAiUsage,
    recordAuditLog,
    recordOcrScanLog,
    profile,
  } = useData();

  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [extractionStatus, setExtractionStatus] = useState<string>('');
  const [tempPurged, setTempPurged] = useState(false);
  const [scanNotice, setScanNotice] = useState('');
  const [scanProvider, setScanProvider] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Editable Form fields after OCR extraction
  const [editMerchant, setEditMerchant] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState(getTodayDateString());
  const [editCategory, setEditCategory] = useState('Food & Canteen');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('UPI');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const duplicateCheck = useMemo(() => {
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) return { isDuplicate: false, confidence: 0 };
    return detectDuplicateTransaction(
      {
        amount: amt,
        date: editDate,
        type: 'expense',
        merchant: editMerchant.trim() || undefined,
        category_name: editCategory,
      },
      transactions
    );
  }, [editAmount, editDate, editMerchant, editCategory, transactions]);

  const budgetImpact = useMemo(() => {
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) return undefined;
    return computeBudgetImpact(
      {
        amount: amt,
        type: 'expense',
        category_name: editCategory,
        date: editDate,
      },
      transactions,
      budget,
      categoryBudgets
    );
  }, [editAmount, editCategory, editDate, transactions, budget, categoryBudgets]);

  const handleFileSelect = (selectedFile: File) => {
    setErrorMsg('');
    setScanNotice('');
    setExtractionStatus('');
    setTempPurged(false);
    setIsSuccess(false);

    const ext = (selectedFile.name.split('.').pop() || '').toLowerCase();
    const valid = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];
    if (!valid.includes(selectedFile.type) && !['jpg', 'jpeg', 'png', 'pdf'].includes(ext)) {
      setErrorMsg('Unsupported file format. Please upload JPG, JPEG, PNG, or PDF receipts only.');
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setErrorMsg('File exceeds the 5MB upload limit.');
      return;
    }

    setFile(selectedFile);
    if (selectedFile.type.startsWith('image/')) {
      setFilePreview(URL.createObjectURL(selectedFile));
    } else {
      setFilePreview(null);
    }

    void scanReceiptFile(selectedFile);
  };

  const scanReceiptFile = async (receiptFile: File) => {
    setIsScanning(true);
    setErrorMsg('');
    setScanNotice('');
    setExtractionStatus('');
    setExtractedData(null);

    try {
      const formData = new FormData();
      formData.append('file', receiptFile);
      formData.append('transactions', JSON.stringify(transactions.slice(0, 40)));
      if (budget) formData.append('budget', JSON.stringify(budget));
      formData.append('categoryBudgets', JSON.stringify(categoryBudgets));

      const res = await fetch('/api/ai/scan-receipt', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json().catch(() => null);
      if (json?.usage) recordAiUsage(json.usage);
      if (json?.telemetryLog) recordOcrScanLog(json.telemetryLog);
      if (json?.tempPurged) setTempPurged(true);
      if (json?.extractionStatus) setExtractionStatus(json.extractionStatus);

      setScanProvider(json?.provider || 'OCR.space Engine 2');

      if (!res.ok) {
        setErrorMsg(
          json?.message ||
            json?.error ||
            'Receipt validation or quota check failed. Review below or retry.'
        );
        return;
      }

      if (json?.message) setScanNotice(json.message);

      if (json?.data) {
        setExtractedData(json.data);
        setEditMerchant(json.data.merchant || '');
        setEditAmount(
          json.data.amount !== null && json.data.amount !== undefined
            ? String(json.data.amount)
            : ''
        );
        setEditDate(json.data.date || getTodayDateString());
        setEditCategory(json.data.category || 'Food & Canteen');
        if (json.data.payment_method) {
          setEditPaymentMethod(json.data.payment_method);
        }
      }
    } catch {
      setErrorMsg('Unable to reach receipt OCR endpoint. Retry or enter receipt details manually below.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Please specify a valid amount greater than ₹0.');
      return;
    }

    const matchedCat = categories.find((c) => c.name === editCategory) || categories[0];

    try {
      await addTransaction({
        user_id: profile.id || 'student-demo-user',
        type: 'expense',
        amount: amt,
        category_name: matchedCat.name,
        category_icon: matchedCat.icon,
        category_color: matchedCat.color,
        payment_method: editPaymentMethod,
        date: editDate,
        merchant: editMerchant.trim() || undefined,
        description: `Receipt scanned: ${file?.name || 'receipt'}`,
        receipt_url: filePreview || undefined,
      });

      recordAuditLog({
        user_id: profile.id || 'student-demo-user',
        actor: 'user_approved',
        action: 'receipt_expense_confirmed',
        resource_type: 'receipt',
        details: {
          fileName: file?.name || 'receipt',
          amount: amt,
          category: matchedCat.name,
          provider: scanProvider || 'manual',
        },
        authorized: true,
      });

      setIsSuccess(true);
      setFile(null);
      setFilePreview(null);
      setExtractedData(null);
      setEditMerchant('');
      setEditAmount('');
      setScanNotice('');
    } catch {
      setErrorMsg('Failed to record receipt transaction.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Scan className="w-5 h-5 text-emerald-600" />
          <span>AI Receipt & Bill Scanner</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Powered by OCR.space Engine 2 & deterministic receipt parsing — always asks your confirmation before saving
        </p>
      </div>

      {/* External OCR Provider Privacy Disclosure */}
      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
        <span>
          <strong>Privacy Notice:</strong> Uploaded receipts (JPG, PNG, PDF) are transmitted securely from our server to{' '}
          <strong>OCR.space</strong> for text extraction and immediately discarded from temporary server memory
          {tempPurged ? ' (last upload buffer purged cleanly).' : '.'}
        </span>
      </div>

      {isSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Receipt verified and recorded to your expenses!</span>
          </div>
          <button
            onClick={() => setIsSuccess(false)}
            className="text-xs font-bold underline cursor-pointer"
          >
            Scan Another
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {scanNotice && (
        <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-xs flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
          <span>{scanNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Dropzone */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            accept="image/png,image/jpeg,image/jpg,application/pdf,.jpg,.jpeg,.png,.pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />

          {file ? (
            <div className="w-full space-y-3">
              {filePreview ? (
                <div className="relative max-h-72 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={filePreview}
                    alt="Receipt preview"
                    className="max-h-72 object-contain"
                  />
                </div>
              ) : (
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex flex-col items-center gap-2">
                  <FileText className="w-10 h-10 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    PDF Document Ready for OCR
                  </span>
                </div>
              )}
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs text-emerald-600 hover:underline font-semibold cursor-pointer"
                >
                  Upload different file
                </button>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => file && void scanReceiptFile(file)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>Retry OCR Scan</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-8 space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <UploadCloud className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  Upload or photograph your receipt
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Supports JPG, JPEG, PNG, and PDF (Max 5MB; 1MB recommended for free OCR tier)
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Select Receipt File
              </button>
            </div>
          )}

          {isScanning && (
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Extracting text via OCR.space & checking duplicates...</span>
            </div>
          )}
        </div>

        {/* Extracted Details & Confirmation Form */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Extracted Information
              </h3>
              {extractedData && extractedData.confidence !== null && extractedData.confidence > 0 && (
                <p
                  className={`text-[11px] font-semibold ${
                    extractedData.confidence >= 0.75
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  OCR Confidence: {Math.round(extractedData.confidence * 100)}% ({scanProvider || 'OCR.space'})
                </p>
              )}
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                extractedData?.uncertainFields?.length || extractionStatus === 'uncertain'
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {extractedData?.uncertainFields?.length
                ? `Review: ${extractedData.uncertainFields.join(', ')}`
                : 'Review & confirm before saving'}
            </span>
          </div>

          {extractedData?.warnings && extractedData.warnings.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>Verification Required Before Saving</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {extractedData.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {extractedData?.candidateAmounts && extractedData.candidateAmounts.length > 1 && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Multiple amounts detected — tap the correct grand total:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {extractedData.candidateAmounts.map((cand) => (
                  <button
                    key={cand}
                    type="button"
                    onClick={() => setEditAmount(String(cand))}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                      Number(editAmount) === cand
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    {formatINR(cand)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {extractedData?.items && extractedData.items.length > 0 && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Detected Line Items ({extractedData.items.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {extractedData.items.slice(0, 8).map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {duplicateCheck.isDuplicate && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                <strong>Possible Duplicate Receipt:</strong> {duplicateCheck.reason}
              </span>
            </div>
          )}

          {budgetImpact && budgetImpact.monthlyBudget > 0 && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                <span>Budget Impact:</span>
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {budgetImpact.utilizationBefore}% → {budgetImpact.utilizationAfter}% ({formatINR(budgetImpact.remainingAfter)} left)
              </span>
            </div>
          )}

          <form onSubmit={handleSaveTransaction} className="space-y-3.5 text-xs">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Merchant / Store
              </label>
              <input
                type="text"
                required
                value={editMerchant}
                onChange={(e) => setEditMerchant(e.target.value)}
                placeholder="Store, Mess, or Canteen name"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Total Amount (₹) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="Enter exact receipt total"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Receipt Date
                </label>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Assigned Category
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {categories
                    .filter((c) => c.type === 'expense')
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Payment Method
                </label>
                <select
                  value={editPaymentMethod}
                  onChange={(e) => setEditPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                  <option value="Debit Card">Debit Card</option>
                  <option value="Cash">Cash</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="Net Banking">Net Banking</option>
                </select>
              </div>
            </div>

            <div className="pt-3">
              <button
                type="submit"
                disabled={!editAmount || parseFloat(editAmount) <= 0}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
              >
                <Check className="w-4 h-4" />
                <span>
                  {duplicateCheck.isDuplicate
                    ? 'Confirm Duplicate & Save Receipt'
                    : 'Confirm & Record Expense'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
