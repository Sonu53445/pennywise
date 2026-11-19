'use client';

import React, { useState } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  Target, 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Trophy, 
  Sparkles, 
  Calendar, 
  TrendingUp,
  PartyPopper,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { formatINR } from '@/lib/utils/currency';
import { SavingsGoal } from '@/lib/types/models';
import { getTodayDateString } from '@/lib/utils/dates';

export default function SavingsPage() {
  const { savingsGoals, addSavingsGoal, contributeToGoal } = useData();

  // Create Goal Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newTargetAmount, setNewTargetAmount] = useState('');
  const [newTargetDate, setNewTargetDate] = useState('2027-05-31');
  const [newMonthlyContrib, setNewMonthlyContrib] = useState('');
  const [newCategory, setNewCategory] = useState('Gadgets');
  const [newColor, setNewColor] = useState('#3b82f6');

  // Contribution Modal (Deposit or Withdrawal)
  const [activeGoal, setActiveGoal] = useState<SavingsGoal | null>(null);
  const [contribType, setContribType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');

  const triggerConfettiCelebration = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmt = parseFloat(newTargetAmount);
    if (isNaN(targetAmt) || targetAmt <= 0) return;

    await addSavingsGoal({
      user_id: 'student-demo-user',
      name: newGoalName.trim(),
      target_amount: targetAmt,
      target_date: newTargetDate,
      monthly_contribution: parseFloat(newMonthlyContrib) || 0,
      category: newCategory,
      color: newColor,
    });

    setIsCreateOpen(false);
    setNewGoalName('');
    setNewTargetAmount('');
    setNewMonthlyContrib('');
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoal) return;
    const amt = parseFloat(contribAmount);
    if (isNaN(amt) || amt <= 0) return;

    const updated = await contributeToGoal(activeGoal.id, amt, contribType, contribNote.trim() || undefined);
    
    // Check if goal reached 100% completion!
    if (updated && updated.current_saved >= updated.target_amount && contribType === 'deposit') {
      triggerConfettiCelebration();
    }

    setActiveGoal(null);
    setContribAmount('');
    setContribNote('');
  };

  const totalSaved = savingsGoals.reduce((sum, g) => sum + g.current_saved, 0);
  const totalTarget = savingsGoals.reduce((sum, g) => sum + g.target_amount, 0);
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Savings Goals & Milestones
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Build discipline for high-value student purchases, gadgets, and emergencies
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Savings Target</span>
        </button>
      </div>

      {/* Aggregate Savings Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-md shadow-emerald-700/20 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-semibold text-emerald-100 uppercase tracking-wider block">
            Total Accumulated Savings
          </span>
          <div className="text-3xl font-black tracking-tight mt-1">
            {formatINR(totalSaved)}
          </div>
          <p className="text-xs text-emerald-100 mt-1">
            Across {savingsGoals.length} active student goals (Total Target: {formatINR(totalTarget)})
          </p>
        </div>

        <div className="w-full md:w-64 space-y-1.5">
          <div className="flex justify-between text-xs font-bold text-emerald-100">
            <span>Overall Progress</span>
            <span>{overallPct}%</span>
          </div>
          <div className="w-full h-3 rounded-full bg-emerald-950/40 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-white transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {savingsGoals.map((goal) => {
          const pct = Math.min(100, Math.round((goal.current_saved / (goal.target_amount || 1)) * 100));
          const isCompleted = pct >= 100;

          return (
            <div
              key={goal.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4 relative overflow-hidden"
            >
              {/* Top bar */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                    style={{ backgroundColor: `${goal.color}20`, color: goal.color }}
                  >
                    {goal.category}
                  </span>
                  {isCompleted && (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                      <Trophy className="w-3 h-3 text-amber-500" />
                      <span>Completed!</span>
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">
                  {goal.name}
                </h3>

                <div className="mt-3 flex items-baseline justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Saved so far</span>
                    <span className="font-bold text-base text-slate-900 dark:text-white">
                      {formatINR(goal.current_saved)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Target</span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {formatINR(goal.target_amount)}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-2.5 w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: goal.color }}
                  />
                </div>

                <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>Target: {goal.target_date}</span>
                  </span>
                  <span className="font-bold" style={{ color: goal.color }}>
                    {pct}%
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex gap-2">
                <button
                  type="button"
                  onClick={() => { setActiveGoal(goal); setContribType('deposit'); }}
                  className="flex-1 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Deposit ₹</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setActiveGoal(goal); setContribType('withdrawal'); }}
                  className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium text-xs flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Withdraw</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* CREATE GOAL MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Create New Student Savings Goal
            </h3>

            <form onSubmit={handleCreateGoal} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Coding Laptop, Goa Semester Break, Emergency Fund"
                  value={newGoalName}
                  onChange={e => setNewGoalName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Target Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    step="100"
                    placeholder="25000"
                    value={newTargetAmount}
                    onChange={e => setNewTargetAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newTargetDate}
                    onChange={e => setNewTargetDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Monthly Contribution (₹)
                  </label>
                  <input
                    type="number"
                    step="50"
                    placeholder="1500"
                    value={newMonthlyContrib}
                    onChange={e => setNewMonthlyContrib(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Category Tag
                  </label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Gadgets">Gadgets</option>
                    <option value="Travel">Travel</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Course / Certification">Course / Certification</option>
                    <option value="College Fees">College Fees</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  Create Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONTRIBUTION (DEPOSIT / WITHDRAWAL) MODAL */}
      {activeGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              {contribType === 'deposit' ? 'Add Deposit to Goal' : 'Withdraw From Goal'}
            </h3>
            <p className="text-xs text-slate-500">
              Target: <strong className="text-slate-800 dark:text-slate-200">{activeGoal.name}</strong>
            </p>

            <form onSubmit={handleContribute} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  step="any"
                  autoFocus
                  required
                  placeholder="500"
                  value={contribAmount}
                  onChange={e => setContribAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Freelance bonus deposit"
                  value={contribNote}
                  onChange={e => setContribNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveGoal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer shadow-xs ${
                    contribType === 'deposit' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {contribType === 'deposit' ? 'Confirm Deposit' : 'Confirm Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
