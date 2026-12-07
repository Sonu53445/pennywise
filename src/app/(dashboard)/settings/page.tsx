'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData } from '@/components/providers/DataProvider';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useAuth } from '@/components/providers/AuthProvider';
import { 
  Settings, 
  User, 
  GraduationCap, 
  Bell, 
  Sparkles, 
  Shield, 
  Download, 
  Trash2, 
  Check, 
  Moon, 
  Sun, 
  Monitor,
  KeyRound,
  ExternalLink,
  Mail,
  Scan,
  PlugZap,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send
} from 'lucide-react';
import { POPULAR_COLLEGES, POPULAR_COURSES } from '@/lib/constants/defaults';
import { LocalStore } from '@/lib/storage/local-store';

interface IntegrationStatusState {
  resend: {
    configured: boolean;
    fromEmail: string;
    usingSandboxSender: boolean;
    domainWarning: string | null;
  };
  ocrSpace: {
    configured: boolean;
    endpoint: string;
    maxFreeFileSizeKB: number;
  };
}

export default function SettingsPage() {
  const {
    profile,
    preferences,
    updateProfile,
    updatePreferences,
    emailLogs,
    ocrScanLogs,
    sendEmailNotification,
    summary,
  } = useData();
  const { theme, setTheme } = useTheme();
  const { signOut } = useAuth();

  const [fullName, setFullName] = useState(profile.full_name || '');
  const [emailInput, setEmailInput] = useState(profile.email || '');
  const [college, setCollege] = useState(profile.college || '');
  const [course, setCourse] = useState(profile.course || '');
  const [yearOfStudy, setYearOfStudy] = useState(profile.year_of_study || '2nd Year');
  const [pocketMoney, setPocketMoney] = useState(profile.monthly_pocket_money?.toString() || '8000');

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatusState | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [testRecipientEmail, setTestRecipientEmail] = useState(profile.email || '');
  const [testSending, setTestSending] = useState<'welcome' | 'budget_alert' | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/integrations/status')
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.ok) {
          setIntegrationStatus({ resend: json.resend, ocrSpace: json.ocrSpace });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const lastSentEmail = emailLogs.find((l) => l.status === 'sent');
  const recentEmailErrors = emailLogs
    .filter((l) => l.status === 'failed' || l.status === 'rate_limited')
    .slice(0, 3);

  const lastSuccessfulScan = ocrScanLogs.find(
    (s) => s.status === 'extracted' || s.status === 'uncertain'
  );
  const recentOcrErrors = ocrScanLogs
    .filter((s) => ['failed', 'quota_exceeded', 'invalid_file', 'empty'].includes(s.status))
    .slice(0, 3);

  const handleSendTestEmail = async (emailType: 'welcome' | 'budget_alert') => {
    setTestSending(emailType);
    setTestResult(null);
    const recipient = testRecipientEmail.trim() || profile.email;
    const res = await sendEmailNotification({
      emailType,
      recipientEmail: recipient,
      recipientName: fullName || profile.full_name,
      bypassPreferenceCheck: emailType === 'welcome',
      data:
        emailType === 'budget_alert'
          ? {
              title: 'Budget Threshold Check (Test Alert)',
              message: `Your current budget utilization is ${summary.budgetUtilization}% with ₹${Math.round(summary.remainingBudget)} remaining this month.`,
              metricLabel: 'Budget Used',
              metricValue: `${summary.budgetUtilization}%`,
            }
          : undefined,
    });
    setTestSending(null);
    setTestResult({
      ok: res.sent,
      message: res.sent
        ? `Email delivered via Resend to ${recipient}!${res.domainWarning ? ` (${res.domainWarning})` : ''}`
        : res.error || `Status: ${res.status}`,
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = emailInput.trim() || profile.email;
    updateProfile({
      full_name: fullName.trim(),
      email: cleanedEmail,
      college,
      course,
      year_of_study: yearOfStudy,
      monthly_pocket_money: parseFloat(pocketMoney) || 0,
    });
    setTestRecipientEmail(cleanedEmail);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleExportAllData = () => {
    const data = {
      profile: LocalStore.getProfile(),
      preferences: LocalStore.getPreferences(),
      transactions: LocalStore.getTransactions(),
      budgets: LocalStore.getBudget(),
      savingsGoals: LocalStore.getSavingsGoals(),
      recurring: LocalStore.getRecurringTransactions(),
      notifications: LocalStore.getNotifications(),
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pennywise-student-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you absolutely sure you want to erase all data and reset PennyWise Student? This cannot be undone.')) {
      LocalStore.clearAllData();
      alert('All local data and student records have been permanently erased.');
      window.location.href = '/login';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-emerald-600" />
          <span>Application Settings</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage your student profile, college credentials, AI configurations, and privacy
        </p>
      </div>

      {savedSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {/* 1. STUDENT PROFILE & COLLEGE */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <GraduationCap className="w-4 h-4 text-emerald-600" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Student Profile & Campus Details
          </h3>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Email Address (Reports & Alerts)
              </label>
              <input
                type="email"
                value={emailInput}
                onChange={e => setEmailInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                College / University
              </label>
              <select
                value={college}
                onChange={e => setCollege(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {POPULAR_COLLEGES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Course of Study
              </label>
              <select
                value={course}
                onChange={e => setCourse(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {POPULAR_COURSES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Year of Study
              </label>
              <select
                value={yearOfStudy}
                onChange={e => setYearOfStudy(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="1st Year">1st Year / Freshman</option>
                <option value="2nd Year">2nd Year / Sophomore</option>
                <option value="3rd Year">3rd Year / Junior</option>
                <option value="4th Year">4th Year / Senior</option>
                <option value="Postgraduate">Postgraduate / Masters / PhD</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Monthly Pocket Money / Base Allowance (₹)
              </label>
              <input
                type="number"
                step="100"
                value={pocketMoney}
                onChange={e => setPocketMoney(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer"
          >
            Update Profile
          </button>
        </form>
      </div>

      {/* 2. THEME & LOCALIZATION */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Moon className="w-4 h-4 text-indigo-500" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Theme & Regional Formatting
          </h3>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              Theme Mode
            </label>
            <div className="flex gap-2">
              {[
                { key: 'light', label: 'Light Mode', icon: Sun },
                { key: 'dark', label: 'Dark Mode', icon: Moon },
                { key: 'system', label: 'System Sync', icon: Monitor },
              ].map(t => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTheme(t.key as 'light' | 'dark' | 'system')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                      theme === t.key
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">Currency</span>
              <span className="text-slate-400">Indian Rupee (INR ₹) - Default</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">Timezone</span>
              <span className="text-slate-400">Asia/Kolkata (IST +5:30)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. EMAIL NOTIFICATION PREFERENCES */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Email Notification Preferences
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.email_notifications !== false}
              onChange={(e) => updatePreferences({ email_notifications: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>All Email Alerts</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            {
              key: 'weekly_summary' as const,
              title: 'Weekly Spending Reports',
              desc: 'Automated weekly breakdown of expenses & savings.',
              checked: preferences.weekly_summary !== false,
            },
            {
              key: 'monthly_summary' as const,
              title: 'Monthly Financial Reports',
              desc: 'Month-end financial health, budget utilization & category top-spenders.',
              checked: preferences.monthly_summary !== false,
            },
            {
              key: 'budget_alerts_enabled' as const,
              title: 'Budget Threshold & Exceeded Alerts',
              desc: 'Instant alerts when monthly or category spending hits 80% / 100%.',
              checked: preferences.budget_alerts_enabled !== false,
            },
            {
              key: 'recurring_reminders_enabled' as const,
              title: 'Recurring Payment Reminders',
              desc: 'Upcoming mess fees, hostel rent, and OTT subscription reminders.',
              checked: preferences.recurring_reminders_enabled !== false,
            },
            {
              key: 'savings_milestone_alerts' as const,
              title: 'Savings Milestone Updates',
              desc: 'Celebratory milestones when savings goals cross 50% or 100%.',
              checked: preferences.savings_milestone_alerts !== false,
            },
          ].map((item) => (
            <label
              key={item.key}
              className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                preferences.email_notifications === false
                  ? 'opacity-50 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700 hover:border-emerald-400'
              }`}
            >
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100">{item.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                disabled={preferences.email_notifications === false}
                checked={item.checked}
                onChange={(e) => updatePreferences({ [item.key]: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </label>
          ))}
        </div>
      </div>

      {/* 4. CONNECTED SERVICES DASHBOARD */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <PlugZap className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Connected Services
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Server-side API secrets masked & never sent to browser
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* RESEND CARD */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-500" />
                <span className="font-bold text-sm text-slate-900 dark:text-white">RESEND</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  statusLoading
                    ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    : integrationStatus?.resend.configured
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                }`}
              >
                {statusLoading
                  ? 'Checking...'
                  : integrationStatus?.resend.configured
                  ? 'Connected & Available'
                  : 'API Key Missing'}
              </span>
            </div>

            <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <p>
                <strong>Service Availability:</strong>{' '}
                {integrationStatus?.resend.configured
                  ? 'Transactional email delivery operational (Resend SDK)'
                  : 'Configure RESEND_API_KEY in server environment'}
              </p>
              <p>
                <strong>Sender Identity:</strong>{' '}
                <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  {integrationStatus?.resend.fromEmail || 'onboarding@resend.dev'}
                </code>
              </p>
              <p>
                <strong>Last Successful Email:</strong>{' '}
                {lastSentEmail
                  ? `${lastSentEmail.email_type.replace('_', ' ')} · ${new Date(lastSentEmail.created_at).toLocaleString('en-IN')}`
                  : 'None recorded in this browser yet'}
              </p>
              {integrationStatus?.resend.domainWarning && (
                <p className="text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xl border border-amber-200 dark:border-amber-800">
                  {integrationStatus.resend.domainWarning}
                </p>
              )}
              {recentEmailErrors.length > 0 && (
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 space-y-1">
                  <p className="font-bold">Recent Email Errors ({recentEmailErrors.length}):</p>
                  {recentEmailErrors.map((err) => (
                    <p key={err.id} className="truncate">
                      • {err.email_type}: {err.error_message || err.status}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 space-y-2">
              <input
                type="email"
                value={testRecipientEmail}
                onChange={(e) => setTestRecipientEmail(e.target.value)}
                placeholder="Recipient email for test..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={testSending !== null}
                  onClick={() => void handleSendTestEmail('welcome')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {testSending === 'welcome' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send Welcome Email</span>
                </button>
                <button
                  type="button"
                  disabled={testSending !== null}
                  onClick={() => void handleSendTestEmail('budget_alert')}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {testSending === 'budget_alert' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bell className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>Test Budget Alert</span>
                </button>
              </div>
              {testResult && (
                <div
                  className={`p-2 rounded-xl border text-[11px] flex items-start gap-1.5 ${
                    testResult.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* OCR.SPACE CARD */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scan className="w-4 h-4 text-emerald-600" />
                  <span className="font-bold text-sm text-slate-900 dark:text-white">OCR.SPACE</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    statusLoading
                      ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      : integrationStatus?.ocrSpace.configured
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {statusLoading
                    ? 'Checking...'
                    : integrationStatus?.ocrSpace.configured
                    ? 'Connected & Available'
                    : 'API Key Missing'}
                </span>
              </div>

              <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <p>
                  <strong>OCR Availability:</strong>{' '}
                  {integrationStatus?.ocrSpace.configured
                    ? `Engine 2 Active · JPG, JPEG, PNG & PDF (max ${integrationStatus.ocrSpace.maxFreeFileSizeKB}KB free tier recommendation)`
                    : 'Configure OCR_SPACE_API_KEY in server environment'}
                </p>
                <p>
                  <strong>Retention Policy:</strong> In-memory extraction only; uploaded bytes discarded immediately.
                </p>
                <p>
                  <strong>Last Successful Scan:</strong>{' '}
                  {lastSuccessfulScan
                    ? `${lastSuccessfulScan.file_name} (${lastSuccessfulScan.status}) · ${new Date(lastSuccessfulScan.created_at).toLocaleString('en-IN')}`
                    : 'None recorded in this browser yet'}
                </p>
                {recentOcrErrors.length > 0 && (
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 space-y-1">
                    <p className="font-bold">Recent OCR Errors ({recentOcrErrors.length}):</p>
                    {recentOcrErrors.map((err) => (
                      <p key={err.id} className="truncate">
                        • {err.file_name} ({err.status}): {err.error_message || 'Extraction error'}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">Total scans recorded: {ocrScanLogs.length}</span>
              <Link
                href="/scanner"
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
              >
                <span>Open Receipt Scanner</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 5. AI & BACKEND CONFIGURATION STATUS */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            AI & Cloud Services Integration
          </h3>
        </div>

        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-200">
                Google Gemini / Claude AI Engine
              </p>
              <p className="text-slate-400 text-[11px]">
                Powers natural language sentence entry and conversational financial insights.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
              Active / Fallback Ready
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-200">
                Supabase PostgreSQL & Row Level Security (RLS)
              </p>
              <p className="text-slate-400 text-[11px]">
                Isolated database schemas ensuring zero cross-tenant access between students.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
              Configured & Guarded
            </span>
          </div>
        </div>
      </div>

      {/* 4. DATA EXPORT & ACCOUNT MANAGEMENT */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Shield className="w-4 h-4 text-emerald-600" />
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Data Privacy & Account Controls
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportAllData}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Export Complete Financial Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={signOut}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Sign Out
          </button>

          <button
            type="button"
            onClick={handleDeleteAccount}
            className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset / Delete All Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
