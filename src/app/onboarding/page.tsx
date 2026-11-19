'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  GraduationCap, 
  Wallet, 
  Target, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles,
  ChevronRight,
  BookOpen,
  PieChart
} from 'lucide-react';
import { POPULAR_COLLEGES, POPULAR_COURSES } from '@/lib/constants/defaults';
import { LocalStore } from '@/lib/storage/local-store';

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);

  // Form State
  const [fullName, setFullName] = useState('Arjun Sharma');
  const [college, setCollege] = useState('Indian Institute of Technology (IIT) Delhi');
  const [course, setCourse] = useState('B.Tech / B.E. (Computer Science / IT)');
  const [yearOfStudy, setYearOfStudy] = useState('2nd Year');
  const [pocketMoney, setPocketMoney] = useState('8000');
  const [preferredBudget, setPreferredBudget] = useState('6500');
  const [selectedIncomeSources, setSelectedIncomeSources] = useState<string[]>([
    'Pocket Money',
    'Freelancing & Projects',
  ]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    'Buy a coding laptop / MacBook',
    'Emergency fund',
  ]);

  const toggleIncomeSource = (source: string) => {
    setSelectedIncomeSources(prev => 
      prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]
    );
  };

  const toggleGoal = (goal: string) => {
    setSelectedGoals(prev => 
      prev.includes(goal) ? prev.filter(g => g !== goal) : [...prev, goal]
    );
  };

  const handleFinish = () => {
    LocalStore.updateProfile({
      full_name: fullName.trim(),
      college,
      course,
      year_of_study: yearOfStudy,
      monthly_pocket_money: parseFloat(pocketMoney) || 0,
      preferred_monthly_budget: parseFloat(preferredBudget) || 0,
      income_sources: selectedIncomeSources,
      financial_goals: selectedGoals,
      onboarded: true,
    });

    if (preferredBudget) {
      LocalStore.saveBudget(new Date().toISOString().slice(0, 7), parseFloat(preferredBudget));
    }

    router.push('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 antialiased">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Header Bar */}
        <div className="px-6 py-5 bg-gradient-to-r from-emerald-600 to-teal-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center font-bold text-sm">
              ₹
            </span>
            <div>
              <h1 className="font-bold text-base leading-tight">Welcome to PennyWise</h1>
              <p className="text-xs text-emerald-100">Step {step} of 3 • Student Setup</p>
            </div>
          </div>
          <button
            onClick={handleFinish}
            className="text-xs text-emerald-100 hover:text-white underline font-medium cursor-pointer"
          >
            Skip for now
          </button>
        </div>

        {/* Step Progress Indicators */}
        <div className="grid grid-cols-3 h-1 bg-slate-100 dark:bg-slate-800">
          <div className={`h-full bg-emerald-500 transition-all ${step >= 1 ? 'opacity-100' : 'opacity-0'}`} />
          <div className={`h-full bg-emerald-500 transition-all ${step >= 2 ? 'opacity-100' : 'opacity-0'}`} />
          <div className={`h-full bg-emerald-500 transition-all ${step >= 3 ? 'opacity-100' : 'opacity-0'}`} />
        </div>

        {/* Step Content */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* STEP 1: Personal & College Info */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-emerald-600" />
                  <span>Tell us about your campus</span>
                </h2>
                <p className="text-xs text-slate-500">
                  This customizes your default budget categories and college lifestyle benchmarks.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="e.g. Arjun Sharma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    College / University
                  </label>
                  <select
                    value={college}
                    onChange={e => setCollege(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {POPULAR_COLLEGES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Course
                    </label>
                    <select
                      value={course}
                      onChange={e => setCourse(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      {POPULAR_COURSES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Year of Study
                    </label>
                    <select
                      value={yearOfStudy}
                      onChange={e => setYearOfStudy(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="Postgraduate">Postgraduate</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Pocket Money & Income Sources */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" />
                  <span>Money In: Monthly Allowance</span>
                </h2>
                <p className="text-xs text-slate-500">
                  How much money do you typically have to work with each month?
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Monthly Pocket Money / Expected Income (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      step="500"
                      value={pocketMoney}
                      onChange={e => setPocketMoney(e.target.value)}
                      className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                    Where does your money come from? (Select all that apply)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      'Pocket Money from Parents',
                      'Freelancing & Tech Gigs',
                      'Internship Stipend',
                      'College Scholarship',
                      'Part-time Tutoring',
                      'Family Support',
                    ].map(src => {
                      const isSel = selectedIncomeSources.includes(src);
                      return (
                        <button
                          key={src}
                          type="button"
                          onClick={() => toggleIncomeSource(src)}
                          className={`p-2.5 rounded-xl border text-left font-medium transition-all cursor-pointer ${
                            isSel
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            {isSel ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-400" />}
                            <span className="truncate">{src}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Monthly Budget & Savings Goals */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <PieChart className="w-5 h-5 text-emerald-600" />
                  <span>Budget Limit & Dream Goals</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Set a monthly spending limit so PennyWise can calculate your safe daily allowances.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Target Monthly Spending Budget (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      step="500"
                      value={preferredBudget}
                      onChange={e => setPreferredBudget(e.target.value)}
                      className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                    What are your personal savings goals?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      'Buy a coding laptop / MacBook',
                      'Emergency medical fund',
                      'Goa / Manali semester break trip',
                      'Buy a smartphone / iPad',
                      'Pay semester fee independently',
                      'Invest in crypto / mutual funds',
                    ].map(goal => {
                      const isSel = selectedGoals.includes(goal);
                      return (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => toggleGoal(goal)}
                          className={`p-2.5 rounded-xl border text-left font-medium transition-all cursor-pointer ${
                            isSel
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            {isSel ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-400" />}
                            <span className="truncate">{goal}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Launch My Dashboard</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
