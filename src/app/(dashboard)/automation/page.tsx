'use client';

import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Play,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  Sliders,
  Plus,
  Trash2,
  Pause,
  FileText,
  Sheet,
  Table,
  Activity,
  Bot,
  Loader2,
  Coins,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useData } from '@/components/providers/DataProvider';
import { formatINR, formatCompactINR } from '@/lib/utils/currency';
import { AutomationRuleActionType, AutomationRuleTriggerType } from '@/lib/types/automation';
import { exportFinancialsToPDF } from '@/lib/utils/export-pdf';
import { exportFinancialsToExcel } from '@/lib/utils/export-excel';
import { exportTransactionsToCSV } from '@/lib/utils/export-csv';

type AutomationTab = 'overview' | 'forecasts' | 'rules' | 'reports' | 'settings';

export default function AutomationPage() {
  const {
    profile,
    preferences,
    transactions,
    categories,
    summary,
    forecast,
    anomalies,
    automationRules,
    automationRuns,
    pendingActions,
    auditLogs,
    usageLogs,
    generatedReports,
    recurring,
    runAutopilot,
    toggleAutomationRule,
    addAutomationRule,
    deleteAutomationRule,
    approvePendingAction,
    rejectPendingAction,
    updatePreferences,
  } = useData();

  const [activeTab, setActiveTab] = useState<AutomationTab>('overview');
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunBanner, setLastRunBanner] = useState('');

  const [providerCaps, setProviderCaps] = useState<{
    gemini: boolean;
    claude: boolean;
    openai: boolean;
    deterministic: boolean;
    activePrimary: string;
  }>({
    gemini: false,
    claude: false,
    openai: false,
    deterministic: true,
    activePrimary: 'deterministic',
  });

  // New Rule Creator State
  const [isCreatingRule, setIsCreatingRule] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState<AutomationRuleTriggerType>('category_threshold');
  const [ruleCategory, setRuleCategory] = useState('Food & Canteen');
  const [ruleThresholdPct, setRuleThresholdPct] = useState('80');
  const [ruleAmountGt, setRuleAmountGt] = useState('500');
  const [ruleDayOfWeek, setRuleDayOfWeek] = useState('0');
  const [ruleAction, setRuleAction] = useState<AutomationRuleActionType>('notify');

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setProviderCaps(d);
      })
      .catch(() => {});
  }, []);

  const handleTriggerAutopilot = async () => {
    setIsRunning(true);
    setLastRunBanner('');
    try {
      const res = await runAutopilot('manual', true);
      setLastRunBanner(res.run.summary);
    } finally {
      setIsRunning(false);
    }
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;

    const condition: Record<string, string | number> = {};
    let desc = '';

    if (ruleTrigger === 'category_threshold') {
      const pct = Math.max(10, Math.min(100, parseInt(ruleThresholdPct, 10) || 80));
      condition.category = ruleCategory;
      condition.threshold_percent = pct;
      desc = `If ${ruleCategory} reaches ${pct}% of budget, trigger ${ruleAction}.`;
    } else if (ruleTrigger === 'budget_threshold') {
      const pct = Math.max(10, Math.min(100, parseInt(ruleThresholdPct, 10) || 80));
      condition.threshold_percent = pct;
      desc = `If monthly budget reaches ${pct}%, trigger ${ruleAction}.`;
    } else if (ruleTrigger === 'transaction_amount') {
      const amt = Math.max(1, parseFloat(ruleAmountGt) || 500);
      condition.amount_gt = amt;
      desc = `When a single expense exceeds ${formatINR(amt)}, trigger ${ruleAction}.`;
    } else if (ruleTrigger === 'schedule_weekly') {
      condition.day_of_week = parseInt(ruleDayOfWeek, 10) || 0;
      desc = `Run weekly every ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][condition.day_of_week] || 'Sunday'}.`;
    } else if (ruleTrigger === 'schedule_monthly') {
      condition.day_of_month = 1;
      desc = 'Run monthly summary and savings calculation.';
    } else {
      desc = 'Monitor unusual spending patterns and notify automatically.';
    }

    addAutomationRule({
      user_id: profile.id || 'student-demo-user',
      name: ruleName.trim(),
      description: desc,
      trigger_type: ruleTrigger,
      condition,
      action_type: ruleAction,
      enabled: true,
    });

    setIsCreatingRule(false);
    setRuleName('');
  };

  const activeRules = automationRules.filter((r) => r.enabled);
  const pausedRules = automationRules.filter((r) => !r.enabled);
  const openPending = pendingActions.filter((a) => a.status === 'pending');
  const failedRuns = automationRuns.filter((r) => r.status === 'failed');

  const totalTokensUsed = usageLogs.reduce(
    (s, u) => s + (u.input_tokens || 0) + (u.output_tokens || 0),
    0
  );
  const totalCostInr = usageLogs.reduce((s, u) => s + (u.estimated_cost_inr || 0), 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Autopilot Command Banner */}
      <div className="rounded-[24px] p-5 sm:p-6 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-md shadow-emerald-700/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-200" />
            <h2 className="text-xl font-black tracking-tight">
              AI Financial Autopilot & Automation
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
              {preferences.ai_autopilot_enabled !== false ? 'Autopilot Active' : 'Autopilot Paused'}
            </span>
          </div>
          <p className="text-xs text-emerald-50/90 max-w-2xl">
            Continuously monitors thresholds, recurring bills, spending spikes, custom rules, forecasts, and verified reports with strict confirmation controls.
          </p>
        </div>

        <button
          onClick={handleTriggerAutopilot}
          disabled={isRunning}
          className="px-4 py-2.5 rounded-2xl bg-white text-emerald-800 hover:bg-emerald-50 font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0 disabled:opacity-60"
        >
          {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-emerald-700" />}
          <span>{isRunning ? 'Running Autopilot...' : 'Run Autopilot Now'}</span>
        </button>
      </div>

      {lastRunBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{lastRunBanner}</span>
        </div>
      )}

      {/* 4 Summary KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400">Active / Paused Rules</span>
          <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
            {activeRules.length}{' '}
            <span className="text-xs font-semibold text-slate-400">/ {pausedRules.length} paused</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400">Pending Approvals</span>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {openPending.length}
            <span className="text-xs font-medium text-slate-400 ml-1">awaiting review</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400">Est. Month-End Spend</span>
          <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
            {formatINR(forecast.estimatedMonthEndSpend)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-400">AI Cost ({usageLogs.length} calls)</span>
          <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            ₹{totalCostInr.toFixed(4)}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: 'Autopilot & Approvals', icon: Activity },
          { id: 'forecasts', label: 'AI Forecasting', icon: TrendingUp },
          { id: 'rules', label: 'Automation Rules', icon: Sliders },
          { id: 'reports', label: 'Auto Reports', icon: FileText },
          { id: 'settings', label: 'Providers, Cost & Safety', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as AutomationTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW, PENDING APPROVALS, TASKS, HISTORY & ERRORS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 cols */}
          <div className="lg:col-span-7 space-y-5">
            {/* Pending Approvals */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  <span>Pending Approvals ({openPending.length})</span>
                </h3>
                <span className="text-[11px] text-slate-400">Confirmation safety guard</span>
              </div>

              {openPending.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No pending AI actions waiting for approval. Actions proposed from Penny AI appear here if queued.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {openPending.map((act) => (
                    <div
                      key={act.id}
                      className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{act.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{act.reason}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => void approvePendingAction(act.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => rejectPendingAction(act.id)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Automation Execution History & Errors */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Automation Runs & Job Health
                </h3>
                {failedRuns.length > 0 && (
                  <span className="text-[11px] font-bold text-rose-600 px-2 py-0.5 rounded-full bg-rose-50">
                    {failedRuns.length} errors
                  </span>
                )}
              </div>

              {automationRuns.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No automation runs logged yet. Click &quot;Run Autopilot Now&quot; above.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
                  {automationRuns.slice(0, 10).map((run) => (
                    <div
                      key={run.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {run.job_name} ({run.run_type})
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            run.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : run.status === 'failed'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {run.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">{run.summary}</p>
                      {run.error_message && (
                        <p className="text-[11px] text-rose-600 font-semibold">{run.error_message}</p>
                      )}
                      <p className="text-[10px] text-slate-400">
                        {new Date(run.started_at).toLocaleString('en-IN')} · Key: {run.idempotency_key}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 cols */}
          <div className="lg:col-span-5 space-y-5">
            {/* Upcoming Scheduled Tasks */}
            <div className="p-5 rounded-2xl bg-emerald-50/75 dark:bg-slate-800/45 border border-emerald-200/70 dark:border-slate-800 space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Upcoming Scheduled Tasks
              </h3>
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800">
                  <p className="font-bold text-slate-800 dark:text-white">Daily Cloud Autopilot Cron</p>
                  <p className="text-[11px] text-slate-500">Runs daily at 07:30 AM IST (`0 2 * * *` UTC)</p>
                </div>
                {recurring
                  .filter((r) => r.status === 'active')
                  .slice(0, 3)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">{r.title}</p>
                        <p className="text-[11px] text-slate-500">Due {r.next_due_date}</p>
                      </div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {formatINR(r.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Recent AI Audit Trail */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Recent AI Audit Trail</span>
              </h3>

              {auditLogs.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No AI audit entries yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                  {auditLogs.slice(0, 12).map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-[11px]"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100">
                        <span>{log.action}</span>
                        <span
                          className={
                            log.authorized ? 'text-emerald-600' : 'text-rose-600'
                          }
                        >
                          {log.actor}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(log.created_at).toLocaleString('en-IN')} · {log.resource_type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AI FINANCIAL FORECASTING */}
      {activeTab === 'forecasts' && (
        <div className="space-y-5">
          {/* Estimate Disclaimer Banner */}
          <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 text-xs flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <strong>Actuals vs. Estimates:</strong> {forecast.disclaimer}
            </div>
          </div>

          {/* Forecast Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-400">Actual Spent MTD</span>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                {formatINR(forecast.actualSpentMTD)}
              </div>
              <span className="text-[11px] text-slate-500">
                Run-rate: {formatINR(forecast.dailyRunRate)}/day
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-indigo-500">Est. Month-End Spend</span>
              <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                {formatINR(forecast.estimatedMonthEndSpend)}
              </div>
              <span className="text-[11px] text-slate-500">
                Includes {formatINR(forecast.upcomingRecurringExpenses)} upcoming bills
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-emerald-600">Est. Month-End Balance</span>
              <div
                className={`text-xl font-black mt-1 ${
                  forecast.estimatedMonthEndBalance >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600'
                }`}
              >
                {formatINR(forecast.estimatedMonthEndBalance)}
              </div>
              <span className="text-[11px] text-slate-500">
                Risk Level: <strong className="uppercase">{forecast.overspendingRisk}</strong>
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-amber-600">Recommended Savings Target</span>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1">
                {formatINR(forecast.recommendedMonthlySavingsTarget)}
              </div>
              <span className="text-[11px] text-slate-500">Realistic goal-aligned monthly target</span>
            </div>
          </div>

          {/* Cumulative Spending Trend Chart: Actual Solid vs Forecast Dashed */}
          <div className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs h-80 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Cumulative Spend: Actuals vs Month-End Estimate
                </h3>
                <p className="text-xs text-slate-400">Solid = recorded transactions · Dashed = projected run-rate</p>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecast.trendPoints}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.3} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={4} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatCompactINR(v)} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(value) => (value !== null ? formatINR(Number(value)) : '-')}
                  />
                  <Line
                    type="monotone"
                    dataKey="actualCumulative"
                    name="Actual Spend"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="estimatedCumulative"
                    name="Estimated Trajectory"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Forecasts & Anomalies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Category-Wise Projections & Risk
              </h3>
              <div className="space-y-2.5 text-xs">
                {forecast.categoryForecasts.map((cf) => (
                  <div
                    key={cf.category}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-800 dark:text-white">{cf.category}</p>
                      <p className="text-[11px] text-slate-500">
                        Actual: {formatINR(cf.actualSpent)} → Est: {formatINR(cf.projectedMonthEnd)}
                        {cf.categoryLimit ? ` (Limit: ${formatINR(cf.categoryLimit)})` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        cf.risk === 'high_risk'
                          ? 'bg-rose-100 text-rose-700'
                          : cf.risk === 'watch'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {cf.risk.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
              <div className="space-y-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Unusual Spending & Optimization</span>
                </h3>
                {anomalies.length === 0 ? (
                  <p className="text-xs text-slate-400">No unusual spending anomalies detected this month.</p>
                ) : (
                  anomalies.slice(0, 4).map((a) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs"
                    >
                      <p className="font-bold text-amber-900 dark:text-amber-200">{a.title}</p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">{a.description}</p>
                    </div>
                  ))
                )}
              </div>

              {forecast.unnecessarySpendCandidates.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="font-bold text-xs text-emerald-700 dark:text-emerald-400">
                    Savings Opportunities (Discretionary Spend)
                  </h4>
                  {forecast.unnecessarySpendCandidates.map((u) => (
                    <p key={u.category} className="text-[11px] text-slate-600 dark:text-slate-300">
                      • {u.suggestion}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONALIZED AUTOMATION RULES */}
      {activeTab === 'rules' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Your Personalized Automation Rules
              </h3>
              <p className="text-xs text-slate-500">
                Enable, pause, delete, or build custom financial triggers
              </p>
            </div>
            <button
              onClick={() => setIsCreatingRule(!isCreatingRule)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Rule</span>
            </button>
          </div>

          {isCreatingRule && (
            <form
              onSubmit={handleCreateRule}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 shadow-xs space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Rule Name *</label>
                  <input
                    required
                    type="text"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g. Alert when Food reaches 80%"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Trigger Type</label>
                  <select
                    value={ruleTrigger}
                    onChange={(e) => setRuleTrigger(e.target.value as AutomationRuleTriggerType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="category_threshold">If Category Budget Reaches %</option>
                    <option value="budget_threshold">If Monthly Budget Reaches %</option>
                    <option value="transaction_amount">When Single Expense Exceeds ₹</option>
                    <option value="schedule_weekly">Every Week (Report)</option>
                    <option value="schedule_monthly">Every Month (Savings Check)</option>
                    <option value="unusual_spend">Unusual Spend Anomaly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ruleTrigger === 'category_threshold' && (
                  <div>
                    <label className="font-semibold block mb-1">Category</label>
                    <select
                      value={ruleCategory}
                      onChange={(e) => setRuleCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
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
                )}

                {(ruleTrigger === 'category_threshold' || ruleTrigger === 'budget_threshold') && (
                  <div>
                    <label className="font-semibold block mb-1">Threshold (%)</label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={ruleThresholdPct}
                      onChange={(e) => setRuleThresholdPct(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                )}

                {ruleTrigger === 'transaction_amount' && (
                  <div>
                    <label className="font-semibold block mb-1">Amount Exceeds (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={ruleAmountGt}
                      onChange={(e) => setRuleAmountGt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                )}

                {ruleTrigger === 'schedule_weekly' && (
                  <div>
                    <label className="font-semibold block mb-1">Day of Week</label>
                    <select
                      value={ruleDayOfWeek}
                      onChange={(e) => setRuleDayOfWeek(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="0">Sunday</option>
                      <option value="1">Monday</option>
                      <option value="5">Friday</option>
                      <option value="6">Saturday</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="font-semibold block mb-1">Action</label>
                  <select
                    value={ruleAction}
                    onChange={(e) => setRuleAction(e.target.value as AutomationRuleActionType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="notify">Send Smart Notification</option>
                    <option value="generate_report">Generate Summary Report</option>
                    <option value="flag_review">Flag for Review</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingRule(false)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  Save Rule
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {automationRules.map((rule) => (
              <div
                key={rule.id}
                className={`p-4 rounded-2xl border transition-all ${
                  rule.enabled
                    ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{rule.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      rule.enabled
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400">
                    Triggered {rule.trigger_count} time(s)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleAutomationRule(rule.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {rule.enabled ? <Pause className="w-3 h-3 text-amber-500" /> : <Play className="w-3 h-3 text-emerald-500" />}
                      <span>{rule.enabled ? 'Pause' : 'Enable'}</span>
                    </button>
                    <button
                      onClick={() => deleteAutomationRule(rule.id)}
                      title="Delete rule"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AUTOMATED REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Instant Verified Exports (PDF, Excel, CSV)
              </h3>
              <p className="text-xs text-slate-500">
                Includes budget performance, savings goals, categories, and recurring payments
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => exportFinancialsToPDF(transactions, summary, profile, 'Autopilot Verified Report')}
                className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => exportFinancialsToExcel(transactions, summary, profile)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Sheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                onClick={() => exportTransactionsToCSV(transactions)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Table className="w-3.5 h-3.5 text-slate-500" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {generatedReports.length === 0 ? (
              <div className="md:col-span-2 p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-400">
                No automated reports generated yet. Click &quot;Run Autopilot Now&quot; to compile weekly and monthly digests.
              </div>
            ) : (
              generatedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{rep.title}</h4>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {rep.period_key}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Income</span>
                      <span className="font-bold text-emerald-600">{formatINR(rep.summary.totalIncome)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Expenses</span>
                      <span className="font-bold text-rose-600">{formatINR(rep.summary.totalExpenses)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Budget Used</span>
                      <span className="font-bold text-slate-800 dark:text-white">{rep.summary.budgetUtilization}%</span>
                    </div>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {rep.summary.highlights.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: AI PROVIDERS, COST, NOTIFICATION CONTROLS & SAFETY */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Provider Capabilities & Usage Stats */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-indigo-600" />
              <span>AI Providers, Fallback & Cost Monitor</span>
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: 'Google Gemini', active: providerCaps.gemini },
                { label: 'Anthropic Claude', active: providerCaps.claude },
                { label: 'OpenAI GPT', active: providerCaps.openai },
                { label: 'Ground-Truth Engine', active: providerCaps.deterministic },
              ].map((p) => (
                <div
                  key={p.label}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{p.label}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      p.active
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {p.active ? 'Ready' : 'Key Missing'}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 block">Calls Tracked</span>
                <span className="font-black text-base">{usageLogs.length}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 block">Total Tokens</span>
                <span className="font-black text-base">{totalTokensUsed.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[10px] text-slate-400 block">Est. Cost</span>
                <span className="font-black text-base text-emerald-600 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" /> ₹{totalCostInr.toFixed(4)}
                </span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Preferred AI Provider Routing</label>
              <select
                value={preferences.preferred_ai_provider || 'auto'}
                onChange={(e) =>
                  updatePreferences({
                    preferred_ai_provider: e.target.value as
                      | 'auto'
                      | 'gemini'
                      | 'claude'
                      | 'openai'
                      | 'deterministic',
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="auto">Automatic Fallback (Gemini → Claude → OpenAI → Ground-Truth)</option>
                <option value="gemini">Google Gemini First</option>
                <option value="claude">Anthropic Claude First</option>
                <option value="openai">OpenAI First</option>
                <option value="deterministic">Local Ground-Truth Engine Only (Zero Cost)</option>
              </select>
            </div>
          </div>

          {/* Smart Notifications & Safety Controls */}
          <div className="space-y-5">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-600" />
                <span>Smart Notification & Autopilot Controls</span>
              </h3>

              {[
                {
                  key: 'ai_autopilot_enabled',
                  label: 'Daily Financial Autopilot',
                  value: preferences.ai_autopilot_enabled !== false,
                },
                {
                  key: 'budget_alerts_enabled',
                  label: 'Deduplicated Budget Threshold Alerts',
                  value: preferences.budget_alerts_enabled,
                },
                {
                  key: 'unusual_spend_alerts',
                  label: 'Unusual Spend Anomaly Alerts',
                  value: preferences.unusual_spend_alerts !== false,
                },
                {
                  key: 'recurring_reminders_enabled',
                  label: 'Upcoming Recurring Payment Reminders',
                  value: preferences.recurring_reminders_enabled !== false,
                },
                {
                  key: 'savings_milestone_alerts',
                  label: 'Savings Goal Milestone Alerts',
                  value: preferences.savings_milestone_alerts !== false,
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs cursor-pointer"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.value}
                    onChange={(e) => updatePreferences({ [item.key]: e.target.checked })}
                    className="accent-emerald-600 w-4 h-4"
                  />
                </label>
              ))}
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-2.5 border border-slate-800">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4" />
                <span>Strict AI Safety Boundaries Active</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-300">
                <li className="flex items-center gap-2">
                  <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Never executes UPI transactions, bank logins, or fund transfers.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Requires explicit confirmation for transaction deletes, adds, and budget updates.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Enforces Supabase RLS per-user isolation and immutable audit logs.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
