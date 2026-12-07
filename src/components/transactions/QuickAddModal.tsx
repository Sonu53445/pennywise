'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  Sparkles,
  Zap,
  Check,
  AlertCircle,
  AlertTriangle,
  Calendar,
  CreditCard,
  Store,
  FileText,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { useData } from '../providers/DataProvider';
import { PaymentMethod, TransactionType } from '@/lib/types/models';
import { ExpensePipelineResult } from '@/lib/types/automation';
import { getTodayDateString } from '@/lib/utils/dates';
import { parseTransactionFromText } from '@/lib/ai/parser';
import {
  computeBudgetImpact,
  detectDuplicateTransaction,
  runExpensePipeline,
} from '@/lib/automation/expense-pipeline';
import { formatINR } from '@/lib/utils/currency';

export function QuickAddModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const {
    categories,
    transactions,
    budget,
    categoryBudgets,
    addTransaction,
    recordAiUsage,
  } = useData();

  // Mode: 'quick' | 'manual' | 'ai'
  const [mode, setMode] = useState<'quick' | 'manual' | 'ai'>('quick');
  const [type, setType] = useState<TransactionType>('expense');

  // Common Form Fields
  const [amount, setAmount] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [date, setDate] = useState<string>(getTodayDateString());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [merchant, setMerchant] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  // AI Prompt State
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isAiParsing, setIsAiParsing] = useState<boolean>(false);
  const [aiExtractedReview, setAiExtractedReview] = useState<ExpensePipelineResult | null>(null);

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const currentCategories = categories.filter((c) => c.type === type);

  // Live duplicate & budget impact check for Quick / Manual modes
  const liveInsights = useMemo(() => {
    const parsedAmt = parseFloat(amount);
    if (isNaN(parsedAmt) || parsedAmt <= 0) return null;
    const selectedCat = categories.find((c) => c.id === categoryId) || currentCategories[0];
    if (!selectedCat) return null;

    const duplicate = detectDuplicateTransaction(
      {
        amount: parsedAmt,
        date,
        type,
        merchant: merchant.trim() || undefined,
        category_name: selectedCat.name,
      },
      transactions
    );

    const impact = computeBudgetImpact(
      {
        amount: parsedAmt,
        type,
        category_name: selectedCat.name,
        date,
      },
      transactions,
      budget,
      categoryBudgets
    );

    return { duplicate, impact };
  }, [amount, categoryId, date, type, merchant, transactions, budget, categoryBudgets, categories, currentCategories]);

  if (!isOpen) return null;

  // Handle AI Natural Language Extraction via API + Local Pipeline Fallback
  const handleAiParse = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiParsing(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/ai/parse-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: aiPrompt,
          transactions: transactions.slice(0, 50),
          budget,
          categoryBudgets,
          categories,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.usage) recordAiUsage(json.usage);
        if (json.transaction) {
          setAiExtractedReview(json.transaction as ExpensePipelineResult);
          setIsAiParsing(false);
          return;
        }
      }

      // Offline / API fallback cleanly using local pipeline
      const parsed = parseTransactionFromText(aiPrompt);
      if (!parsed) {
        setErrorMsg('Could not detect amount. Try e.g.: "Spent ₹150 on canteen lunch today"');
        setIsAiParsing(false);
        return;
      }

      const pipeline = runExpensePipeline(parsed, {
        existingTransactions: transactions,
        budget,
        categoryBudgets,
        categories,
      });
      setAiExtractedReview(pipeline);
    } catch {
      const parsed = parseTransactionFromText(aiPrompt);
      if (!parsed) {
        setErrorMsg('Could not detect amount. Try e.g.: "Spent ₹150 on canteen lunch today"');
      } else {
        const pipeline = runExpensePipeline(parsed, {
          existingTransactions: transactions,
          budget,
          categoryBudgets,
          categories,
        });
        setAiExtractedReview(pipeline);
      }
    } finally {
      setIsAiParsing(false);
    }
  };

  const handleConfirmAiTransaction = async () => {
    if (!aiExtractedReview || aiExtractedReview.amount <= 0) return;
    setIsSubmitting(true);
    try {
      await addTransaction({
        user_id: 'student-demo-user',
        type: aiExtractedReview.type,
        amount: aiExtractedReview.amount,
        category_name: aiExtractedReview.category_name,
        category_icon: aiExtractedReview.category_icon,
        category_color: aiExtractedReview.category_color,
        payment_method: aiExtractedReview.payment_method,
        date: aiExtractedReview.date,
        merchant: aiExtractedReview.merchant,
        description: aiExtractedReview.description,
      });
      resetAndClose();
    } catch {
      setErrorMsg('Failed to record transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Please enter a valid amount greater than ₹0');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId) || currentCategories[0];
    if (!selectedCat) {
      setErrorMsg('Please select a category');
      return;
    }

    setIsSubmitting(true);
    try {
      const enriched = runExpensePipeline(
        {
          type,
          amount: parsedAmount,
          category_name: selectedCat.name,
          date,
          payment_method: paymentMethod,
          merchant: merchant.trim() || undefined,
          description: description.trim() || undefined,
        },
        { existingTransactions: transactions, budget, categoryBudgets, categories }
      );

      await addTransaction({
        user_id: 'student-demo-user',
        type,
        amount: parsedAmount,
        category_id: selectedCat.id,
        category_name: selectedCat.name,
        category_icon: selectedCat.icon,
        category_color: selectedCat.color,
        payment_method: paymentMethod,
        date,
        merchant: enriched.merchant,
        description: enriched.description,
      });

      resetAndClose();
    } catch {
      setErrorMsg('Failed to save transaction. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setAmount('');
    setMerchant('');
    setDescription('');
    setAiPrompt('');
    setAiExtractedReview(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
              ₹
            </span>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Record Money In / Out
            </h2>
          </div>
          <button
            onClick={resetAndClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switchers: Expense vs Income & Mode */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-4 pb-2 space-y-2.5 sm:space-y-3">
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                setAiExtractedReview(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Expense (- ₹)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setAiExtractedReview(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Income (+ ₹)
            </button>
          </div>

          <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs">
            <button
              onClick={() => setMode('quick')}
              className={`pb-2.5 px-3 font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                mode === 'quick'
                  ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Quick Entry</span>
            </button>

            <button
              onClick={() => setMode('manual')}
              className={`pb-2.5 px-3 font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                mode === 'manual'
                  ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Detailed</span>
            </button>

            <button
              onClick={() => setMode('ai')}
              className={`pb-2.5 px-3 font-semibold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                mode === 'ai'
                  ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span>AI Sentence Entry</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="px-4 sm:px-6 py-3 overflow-y-auto flex-1 custom-scrollbar">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'ai' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Type what you spent in plain English or Hinglish:
                </label>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Spent ₹180 on canteen thali today, or Got ₹5000 pocket money from papa yesterday"
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="text-slate-400 self-center">Try:</span>
                {[
                  '₹120 for metro card topup',
                  '₹250 on lunch today',
                  'Got ₹3500 freelancing stipend',
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setAiPrompt(s)}
                    className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAiParse}
                disabled={isAiParsing || !aiPrompt.trim()}
                className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                {isAiParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Extract with AI & Check Impact</span>
              </button>

              {aiExtractedReview && (
                <div className="mt-4 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <Check className="w-4 h-4 text-emerald-600" />
                      Extracted Details ({Math.round(aiExtractedReview.confidence * 100)}% conf.)
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-200 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-300 font-semibold uppercase">
                      {aiExtractedReview.type}
                    </span>
                  </div>

                  {aiExtractedReview.duplicateCheck.isDuplicate && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Possible Duplicate:</strong> {aiExtractedReview.duplicateCheck.reason}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-indigo-100 dark:border-slate-700">
                      <span className="text-slate-400 text-[10px] block">Amount</span>
                      <span className="font-bold text-base text-slate-900 dark:text-white">
                        {formatINR(aiExtractedReview.amount)}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-indigo-100 dark:border-slate-700">
                      <span className="text-slate-400 text-[10px] block">Category</span>
                      <span className="font-semibold text-slate-900 dark:text-white truncate block">
                        {aiExtractedReview.category_name}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-indigo-100 dark:border-slate-700">
                      <span className="text-slate-400 text-[10px] block">Date</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {aiExtractedReview.date}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-indigo-100 dark:border-slate-700">
                      <span className="text-slate-400 text-[10px] block">Payment Method</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {aiExtractedReview.payment_method}
                      </span>
                    </div>
                  </div>

                  {aiExtractedReview.budgetImpact && aiExtractedReview.budgetImpact.monthlyBudget > 0 && (
                    <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-800/80 border border-indigo-100 dark:border-slate-700 text-[11px] flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        Monthly Budget Impact:
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {aiExtractedReview.budgetImpact.utilizationBefore}% →{' '}
                        {aiExtractedReview.budgetImpact.utilizationAfter}% (
                        {formatINR(aiExtractedReview.budgetImpact.remainingAfter)} left)
                      </span>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500 italic">
                    &quot;{aiExtractedReview.description}&quot;
                  </p>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setAiExtractedReview(null)}
                      className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Edit Prompt
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAiTransaction}
                      disabled={isSubmitting}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                    >
                      {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      <span>Confirm & Save</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Amount (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="any"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xl font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Select Category *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1 custom-scrollbar">
                  {currentCategories.map((cat) => {
                    const isSelected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`p-2.5 rounded-xl border text-left text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 font-semibold shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {mode === 'manual' && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Date</span>
                      </label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                        <span>Payment Method</span>
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                      >
                        <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                        <option value="Cash">Cash</option>
                        <option value="Debit Card">Debit Card</option>
                        <option value="Credit Card">Credit Card</option>
                        <option value="Net Banking">Net Banking</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Store className="w-3.5 h-3.5 text-slate-400" />
                      <span>Merchant / Store (Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                      placeholder="e.g. Campus Canteen, Metro Counter, Amazon"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Description / Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. Lunch with batchmates after physics lab"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* Live Duplicate & Budget Impact Preview */}
              {liveInsights && (
                <div className="space-y-2">
                  {liveInsights.duplicate.isDuplicate && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Duplicate Warning:</strong> {liveInsights.duplicate.reason}
                      </span>
                    </div>
                  )}
                  {liveInsights.impact && liveInsights.impact.monthlyBudget > 0 && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        {liveInsights.impact.crossesThreshold && liveInsights.impact.crossesThreshold >= 90 ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        <span>Budget Impact:</span>
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {liveInsights.impact.utilizationBefore}% → {liveInsights.impact.utilizationAfter}% ({formatINR(liveInsights.impact.remainingAfter)} left)
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>
                    {liveInsights?.duplicate.isDuplicate
                      ? `Confirm Duplicate & Save`
                      : `Save ${type === 'expense' ? 'Expense' : 'Income'}`}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
