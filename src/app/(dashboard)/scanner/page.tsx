'use client';

import React, { useState, useRef } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  Scan, 
  UploadCloud, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Edit3, 
  Check, 
  Trash2,
  Calendar,
  CreditCard,
  Building2,
  Tag
} from 'lucide-react';
import { formatINR } from '@/lib/utils/currency';
import { PaymentMethod } from '@/lib/types/models';
import { getTodayDateString } from '@/lib/utils/dates';

interface ExtractedData {
  merchant: string;
  amount: number;
  date: string;
  category: string;
  confidence: number;
  items?: string[];
  summary?: string;
}

export default function ReceiptScannerPage() {
  const { addTransaction, categories } = useData();

  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  // Editable Form fields after OCR extraction
  const [editMerchant, setEditMerchant] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState(getTodayDateString());
  const [editCategory, setEditCategory] = useState('Food & Canteen');
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>('UPI');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (selectedFile: File) => {
    setErrorMsg('');
    setIsSuccess(false);

    // Validate type
    const valid = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf', 'image/webp'];
    if (!valid.includes(selectedFile.type)) {
      setErrorMsg('Invalid format. Please upload JPG, PNG, or PDF.');
      return;
    }

    if (selectedFile.size > 8 * 1024 * 1024) {
      setErrorMsg('File exceeds 8MB size limit.');
      return;
    }

    setFile(selectedFile);
    if (selectedFile.type.startsWith('image/')) {
      setFilePreview(URL.createObjectURL(selectedFile));
    } else {
      setFilePreview(null);
    }

    // Auto trigger scanning
    scanReceiptFile(selectedFile);
  };

  const scanReceiptFile = async (receiptFile: File) => {
    setIsScanning(true);
    setErrorMsg('');
    setExtractedData(null);

    try {
      const formData = new FormData();
      formData.append('file', receiptFile);

      const res = await fetch('/api/ai/scan-receipt', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Receipt scanner API error');
      }

      const json = await res.json();
      if (json.data) {
        setExtractedData(json.data);
        setEditMerchant(json.data.merchant || 'Campus Store');
        setEditAmount(json.data.amount?.toString() || '0');
        setEditDate(json.data.date || getTodayDateString());
        setEditCategory(json.data.category || 'Food & Canteen');
      }
    } catch {
      setErrorMsg('Failed to process receipt image. Please enter details manually.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(editAmount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Please specify a valid amount.');
      return;
    }

    const matchedCat = categories.find(c => c.name === editCategory) || categories[0];

    try {
      await addTransaction({
        user_id: 'student-demo-user',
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

      setIsSuccess(true);
      setFile(null);
      setFilePreview(null);
      setExtractedData(null);
    } catch {
      setErrorMsg('Failed to record receipt transaction.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Scan className="w-5 h-5 text-emerald-600" />
          <span>AI Receipt & Bill Scanner</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Upload canteen tokens, bookstore receipts, mess bills, or UPI recharge screenshots
        </p>
      </div>

      {isSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Receipt verified and successfully recorded to your expenses!</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Dropzone */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            accept="image/png,image/jpeg,image/jpg,application/pdf"
            className="hidden"
            onChange={e => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />

          {filePreview ? (
            <div className="w-full space-y-3">
              <div className="relative max-h-72 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={filePreview}
                  alt="Receipt preview"
                  className="max-h-72 object-contain"
                />
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {file?.name} ({(file?.size ? file.size / 1024 : 0).toFixed(1)} KB)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-emerald-600 hover:underline font-semibold"
              >
                Upload different file
              </button>
            </div>
          ) : (
            <div className="py-8 space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                <UploadCloud className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  Drag and drop your receipt or bill
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Supports PNG, JPG, JPEG, and PDF (Max 8MB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Select File
              </button>
            </div>
          )}

          {isScanning && (
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Scanning receipt with AI vision and extracting figures...</span>
            </div>
          )}
        </div>

        {/* Extracted Details & Confirmation Form */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Extracted Information
            </h3>
            <span className="text-[10px] font-semibold text-slate-400">
              Review & edit before saving
            </span>
          </div>

          <form onSubmit={handleSaveTransaction} className="space-y-3.5 text-xs">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Merchant / Store
              </label>
              <input
                type="text"
                required
                value={editMerchant}
                onChange={e => setEditMerchant(e.target.value)}
                placeholder="Store or Canteen name"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Extracted Total (₹) *
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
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
                  onChange={e => setEditDate(e.target.value)}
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
                  onChange={e => setEditCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {categories.filter(c => c.type === 'expense').map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Payment Method
                </label>
                <select
                  value={editPaymentMethod}
                  onChange={e => setEditPaymentMethod(e.target.value as PaymentMethod)}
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
                <span>Confirm & Record Expense</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
