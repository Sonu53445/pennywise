'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { addMonths, format } from 'date-fns';
import {
  Transaction,
  Budget,
  CategoryBudget,
  SavingsGoal,
  RecurringTransaction,
  Category,
  Profile,
  Notification,
  UserPreferences,
  PaymentMethod,
  TransactionType,
} from '@/lib/types/models';
import {
  AiAuditLogEntry,
  AiUsageLogEntry,
  AutomationRule,
  AutomationRun,
  AutopilotExecutionResult,
  GeneratedReport,
  PendingAiAction,
  SpendingAnomaly,
  SpendingForecast,
} from '@/lib/types/automation';
import type { EmailCategory, EmailDeliveryLog, OcrScanLog } from '@/lib/types/integrations';
import { LocalStore } from '@/lib/storage/local-store';
import { calculateDashboardSummary } from '@/lib/utils/calculations';
import { getCurrentMonthString, getTodayDateString } from '@/lib/utils/dates';
import { getPendingSyncCount } from '@/lib/storage/indexed-db';
import { generateSpendingForecast } from '@/lib/automation/forecasting';
import { detectSpendingAnomalies, runFinancialAutopilot } from '@/lib/automation/engine';

interface DataContextType {
  profile: Profile;
  preferences: UserPreferences;
  transactions: Transaction[];
  categories: Category[];
  budget: Budget | null;
  categoryBudgets: CategoryBudget[];
  savingsGoals: SavingsGoal[];
  recurring: RecurringTransaction[];
  notifications: Notification[];
  unreadNotificationCount: number;
  summary: ReturnType<typeof calculateDashboardSummary>;
  forecast: SpendingForecast;
  anomalies: SpendingAnomaly[];
  automationRules: AutomationRule[];
  automationRuns: AutomationRun[];
  pendingActions: PendingAiAction[];
  auditLogs: AiAuditLogEntry[];
  usageLogs: AiUsageLogEntry[];
  generatedReports: GeneratedReport[];
  emailLogs: EmailDeliveryLog[];
  ocrScanLogs: OcrScanLog[];
  isOnline: boolean;
  pendingSyncCount: number;
  isLoading: boolean;
  isQuickAddOpen: boolean;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;

  // Core Actions
  addTransaction: (tx: Omit<Transaction, 'id' | 'created_at'>) => Promise<Transaction>;
  addBatchTransactions: (txs: Omit<Transaction, 'id' | 'created_at'>[]) => Promise<Transaction[]>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => Promise<Transaction | null>;
  deleteTransaction: (id: string) => Promise<boolean>;
  saveMonthlyBudget: (amount: number) => Promise<Budget>;
  saveCategoryBudgetLimit: (cat: {
    category_id: string;
    category_name: string;
    category_icon?: string;
    category_color?: string;
    limit_amount: number;
  }) => Promise<CategoryBudget[]>;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'current_saved' | 'status'>) => Promise<SavingsGoal>;
  contributeToGoal: (goalId: string, amount: number, type: 'deposit' | 'withdrawal', note?: string) => Promise<SavingsGoal | null>;
  addRecurringTransaction: (rec: Omit<RecurringTransaction, 'id'>) => Promise<RecurringTransaction>;
  updateRecurringTransaction: (id: string, updates: Partial<RecurringTransaction>) => Promise<RecurringTransaction | null>;
  deleteRecurringTransaction: (id: string) => Promise<void>;
  addCustomCategory: (cat: Omit<Category, 'id'>) => Promise<Category>;
  deleteCustomCategory: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateProfile: (updates: Partial<Profile>) => void;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  refreshData: () => void;

  // AI & Automation Actions
  runAutopilot: (runType?: 'scheduled' | 'manual' | 'event', force?: boolean) => Promise<AutopilotExecutionResult>;
  addAutomationRule: (rule: Omit<AutomationRule, 'id' | 'created_at' | 'trigger_count'>) => AutomationRule;
  updateAutomationRule: (id: string, updates: Partial<AutomationRule>) => void;
  toggleAutomationRule: (id: string) => void;
  deleteAutomationRule: (id: string) => void;
  queuePendingAction: (action: Omit<PendingAiAction, 'id' | 'created_at' | 'status'>) => PendingAiAction;
  approvePendingAction: (actionOrId: string | Omit<PendingAiAction, 'id' | 'created_at' | 'status'>) => Promise<void>;
  rejectPendingAction: (actionId: string) => void;
  recordAiUsage: (entry: AiUsageLogEntry) => void;
  recordAuditLog: (entry: Omit<AiAuditLogEntry, 'id' | 'created_at'>) => void;
  recordEmailLog: (entry: EmailDeliveryLog) => void;
  recordOcrScanLog: (entry: OcrScanLog) => void;
  sendEmailNotification: (params: {
    emailType: EmailCategory;
    recipientEmail?: string;
    recipientName?: string;
    dedupeKey?: string;
    bypassPreferenceCheck?: boolean;
    data?: Record<string, unknown>;
  }) => Promise<{ sent: boolean; status: string; log?: EmailDeliveryLog; error?: string; domainWarning?: string }>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(() => LocalStore.getProfile());
  const [preferences, setPreferences] = useState<UserPreferences>(() => LocalStore.getPreferences());
  const [transactions, setTransactions] = useState<Transaction[]>(() => LocalStore.getTransactions());
  const [categories, setCategories] = useState<Category[]>(() => LocalStore.getCategories());
  const [budget, setBudget] = useState<Budget | null>(() => LocalStore.getBudget(getCurrentMonthString()));
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>(() => {
    const initialBudget = LocalStore.getBudget(getCurrentMonthString());
    return initialBudget ? LocalStore.getCategoryBudgets(initialBudget.id) : [];
  });
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>(() => LocalStore.getSavingsGoals());
  const [recurring, setRecurring] = useState<RecurringTransaction[]>(() => LocalStore.getRecurringTransactions());
  const [notifications, setNotifications] = useState<Notification[]>(() => LocalStore.getNotifications());
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>(() => LocalStore.getAutomationRules());
  const [automationRuns, setAutomationRuns] = useState<AutomationRun[]>(() => LocalStore.getAutomationRuns());
  const [pendingActions, setPendingActions] = useState<PendingAiAction[]>(() => LocalStore.getPendingActions());
  const [auditLogs, setAuditLogs] = useState<AiAuditLogEntry[]>(() => LocalStore.getAuditLogs());
  const [usageLogs, setUsageLogs] = useState<AiUsageLogEntry[]>(() => LocalStore.getAiUsageLogs());
  const [generatedReports, setGeneratedReports] = useState<GeneratedReport[]>(() => LocalStore.getGeneratedReports());
  const [emailLogs, setEmailLogs] = useState<EmailDeliveryLog[]>(() => LocalStore.getEmailLogs());
  const [ocrScanLogs, setOcrScanLogs] = useState<OcrScanLog[]>(() => LocalStore.getOcrScanLogs());

  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isLoading] = useState<boolean>(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);

  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== 'undefined' ? navigator.onLine : true),
    () => true
  );

  const openQuickAdd = useCallback(() => setIsQuickAddOpen(true), []);
  const closeQuickAdd = useCallback(() => setIsQuickAddOpen(false), []);

  const refreshData = useCallback(() => {
    const prof = LocalStore.getProfile();
    const prefs = LocalStore.getPreferences();
    const txs = LocalStore.getTransactions();
    const cats = LocalStore.getCategories();
    const bgt = LocalStore.getBudget(getCurrentMonthString());
    const cBgts = bgt ? LocalStore.getCategoryBudgets(bgt.id) : [];
    const sGoals = LocalStore.getSavingsGoals();
    const recs = LocalStore.getRecurringTransactions();
    const notifs = LocalStore.getNotifications();

    setProfile(prof);
    setPreferences(prefs);
    setTransactions(txs);
    setCategories(cats);
    setBudget(bgt);
    setCategoryBudgets(cBgts);
    setSavingsGoals(sGoals);
    setRecurring(recs);
    setNotifications(notifs);
    setAutomationRules(LocalStore.getAutomationRules());
    setAutomationRuns(LocalStore.getAutomationRuns());
    setPendingActions(LocalStore.getPendingActions());
    setAuditLogs(LocalStore.getAuditLogs());
    setUsageLogs(LocalStore.getAiUsageLogs());
    setGeneratedReports(LocalStore.getGeneratedReports());
    setEmailLogs(LocalStore.getEmailLogs());
    setOcrScanLogs(LocalStore.getOcrScanLogs());

    getPendingSyncCount().then(setPendingSyncCount).catch(() => {});
  }, []);

  const runAutopilot = useCallback(
    async (
      runType: 'scheduled' | 'manual' | 'event' = 'manual',
      force = false
    ): Promise<AutopilotExecutionResult> => {
      const currentMonth = getCurrentMonthString();
      const bgt = LocalStore.getBudget(currentMonth);
      const cBgts = bgt ? LocalStore.getCategoryBudgets(bgt.id) : [];
      const currentTxs = LocalStore.getTransactions();
      const currentNotifs = LocalStore.getNotifications();
      const currentReports = LocalStore.getGeneratedReports();
      const currentRuns = LocalStore.getAutomationRuns();
      const currentRules = LocalStore.getAutomationRules();
      const currentPrefs = LocalStore.getPreferences();
      const currentRecs = LocalStore.getRecurringTransactions();
      const currentGoals = LocalStore.getSavingsGoals();
      const prof = LocalStore.getProfile();

      const {
        result,
        updatedBudget,
        updatedRecurring,
        newNotifications,
        updatedRules,
        generatedReports: newlyCreatedReports,
      } = runFinancialAutopilot({
        userId: prof.id || 'student-demo-user',
        transactions: currentTxs,
        budget: bgt,
        categoryBudgets: cBgts,
        recurring: currentRecs,
        savingsGoals: currentGoals,
        rules: currentRules,
        preferences: currentPrefs,
        existingNotifications: currentNotifs,
        existingReports: currentReports,
        existingRuns: currentRuns,
        runType,
        force,
      });

      if (result.run.status !== 'skipped') {
        // Persist generated recurring transactions safely (check dedupe id)
        if (result.generatedTransactions.length > 0) {
          const existingIds = new Set(currentTxs.map((t) => t.id));
          for (const gtx of result.generatedTransactions) {
            if (!existingIds.has(gtx.id)) {
              LocalStore.addTransaction(gtx);
            }
          }
        }

        // Update recurring next due dates & last_processed_date
        for (const rec of updatedRecurring) {
          LocalStore.updateRecurring(rec.id, rec);
        }

        // Persist budget alert flags
        if (updatedBudget) {
          LocalStore.saveBudget(currentMonth, updatedBudget.total_budget, {
            alert_50_sent: updatedBudget.alert_50_sent,
            alert_75_sent: updatedBudget.alert_75_sent,
            alert_90_sent: updatedBudget.alert_90_sent,
            alert_100_sent: updatedBudget.alert_100_sent,
          });
        }

        // Persist deduplicated notifications
        for (const notif of newNotifications) {
          LocalStore.addNotification(notif);
        }

        // Persist rules trigger stats & generated reports & audit logs
        LocalStore.saveAutomationRules(updatedRules);
        if (newlyCreatedReports.length > 0) {
          LocalStore.saveGeneratedReports([...newlyCreatedReports, ...currentReports]);
        }
        LocalStore.appendAuditLogs(result.auditLogsAdded);
        LocalStore.saveAutomationRun(result.run);

        // Trigger deduplicated Resend smart alerts/reports in background when notifications are enabled
        if (prof.email && currentPrefs.email_notifications) {
          const existingEmailLogs = LocalStore.getEmailLogs();
          const sentKeys = new Set(existingEmailLogs.map((l) => l.dedupe_key).filter(Boolean));
          let emailDispatchCount = 0;

          for (const notif of newNotifications) {
            if (emailDispatchCount >= 2) break;
            const dKey = notif.dedupe_key ? `email-${notif.dedupe_key}` : undefined;
            if (dKey && sentKeys.has(dKey)) continue;

            let emailType: EmailCategory | null = null;
            if (notif.type === 'budget_warning' || notif.type === 'anomaly') {
              emailType =
                notif.title.toLowerCase().includes('exceeded') || notif.message.includes('100%')
                  ? 'budget_exceeded'
                  : 'budget_alert';
            } else if (notif.type === 'recurring') {
              emailType = 'recurring_reminder';
            } else if (notif.type === 'achievement') {
              emailType = 'savings_milestone';
            }

            if (!emailType) continue;
            emailDispatchCount += 1;
            if (dKey) sentKeys.add(dKey);

            void fetch('/api/email/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                recipientEmail: prof.email,
                recipientName: prof.full_name,
                emailType,
                dedupeKey: dKey,
                preferences: currentPrefs,
                existingLogs: existingEmailLogs.slice(0, 50),
                data: {
                  title: notif.title,
                  message: notif.message,
                },
              }),
            })
              .then((res) => res.json())
              .then((json) => {
                if (json?.log) {
                  LocalStore.appendEmailLog(json.log);
                  setEmailLogs(LocalStore.getEmailLogs());
                }
              })
              .catch(() => {});
          }

          const latestReport = newlyCreatedReports[0];
          if (latestReport) {
            const reportEmailType: EmailCategory =
              latestReport.report_type === 'monthly_health'
                ? 'monthly_report'
                : latestReport.report_type === 'savings_progress'
                ? 'savings_progress'
                : latestReport.report_type === 'budget_performance'
                ? 'budget_performance'
                : 'weekly_report';
            const reportKey = `email-report-${latestReport.id}`;
            if (!sentKeys.has(reportKey)) {
              const reportSummary = calculateDashboardSummary(
                currentTxs,
                updatedBudget || bgt,
                currentGoals,
                updatedRecurring,
                currentMonth
              );
              void fetch('/api/email/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  recipientEmail: prof.email,
                  recipientName: prof.full_name,
                  emailType: reportEmailType,
                  dedupeKey: reportKey,
                  preferences: currentPrefs,
                  existingLogs: existingEmailLogs.slice(0, 50),
                  data: {
                    periodLabel: latestReport.period_key,
                    totalIncome: latestReport.summary.totalIncome,
                    totalExpenses: latestReport.summary.totalExpenses,
                    remainingBudget: reportSummary.remainingBudget,
                    budgetUtilization: latestReport.summary.budgetUtilization,
                    currentSavings: reportSummary.currentSavings,
                    topCategory: latestReport.summary.topCategory || 'Food & Canteen',
                    highlights: latestReport.summary.highlights.slice(0, 3),
                  },
                }),
              })
                .then((res) => res.json())
                .then((json) => {
                  if (json?.log) {
                    LocalStore.appendEmailLog(json.log);
                    setEmailLogs(LocalStore.getEmailLogs());
                  }
                })
                .catch(() => {});
            }
          }
        }

        refreshData();
      }

      return result;
    },
    [refreshData]
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.warn('SW registration skipped:', err);
        });
      }

      const timer = setTimeout(() => {
        refreshData();

        // Run daily scheduled autopilot idempotently when enabled
        const prefs = LocalStore.getPreferences();
        const todayKey = `scheduled-${getTodayDateString()}`;
        const alreadyRanToday = LocalStore.getAutomationRuns().some(
          (r) => r.idempotency_key === todayKey && r.status === 'completed'
        );
        if (prefs.ai_autopilot_enabled !== false && !alreadyRanToday) {
          void runAutopilot('scheduled', false);
        }
      }, 0);

      return () => clearTimeout(timer);
    }
  }, [refreshData, runAutopilot]);

  const summary = useMemo(
    () =>
      calculateDashboardSummary(
        transactions,
        budget,
        savingsGoals,
        recurring,
        getCurrentMonthString()
      ),
    [transactions, budget, savingsGoals, recurring]
  );

  const forecast = useMemo(
    () =>
      generateSpendingForecast(
        transactions,
        budget,
        categoryBudgets,
        recurring,
        savingsGoals
      ),
    [transactions, budget, categoryBudgets, recurring, savingsGoals]
  );

  const anomalies = useMemo(
    () => detectSpendingAnomalies(transactions),
    [transactions]
  );

  const unreadNotificationCount = notifications.filter((n) => !n.is_read).length;

  const recordAuditLog = useCallback((entry: Omit<AiAuditLogEntry, 'id' | 'created_at'>) => {
    LocalStore.appendAuditLogs([
      {
        ...entry,
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
      },
    ]);
    setAuditLogs(LocalStore.getAuditLogs());
  }, []);

  const recordAiUsage = useCallback((entry: AiUsageLogEntry) => {
    LocalStore.appendAiUsageLog(entry);
    setUsageLogs(LocalStore.getAiUsageLogs());
  }, []);

  const recordEmailLog = useCallback((entry: EmailDeliveryLog) => {
    LocalStore.appendEmailLog(entry);
    setEmailLogs(LocalStore.getEmailLogs());
  }, []);

  const recordOcrScanLog = useCallback((entry: OcrScanLog) => {
    LocalStore.appendOcrScanLog(entry);
    setOcrScanLogs(LocalStore.getOcrScanLogs());
  }, []);

  const sendEmailNotification = useCallback(
    async (params: {
      emailType: EmailCategory;
      recipientEmail?: string;
      recipientName?: string;
      dedupeKey?: string;
      bypassPreferenceCheck?: boolean;
      data?: Record<string, unknown>;
    }) => {
      const targetEmail = params.recipientEmail || LocalStore.getProfile().email;
      const targetName = params.recipientName || LocalStore.getProfile().full_name || 'Sonu';
      if (!targetEmail) {
        return { sent: false, status: 'failed', error: 'No recipient email configured in Profile.' };
      }

      try {
        const res = await fetch('/api/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientEmail: targetEmail,
            recipientName: targetName,
            emailType: params.emailType,
            dedupeKey: params.dedupeKey,
            bypassPreferenceCheck: params.bypassPreferenceCheck,
            preferences: LocalStore.getPreferences(),
            existingLogs: LocalStore.getEmailLogs().slice(0, 50),
            data: params.data,
          }),
        });
        const json = await res.json();
        if (json?.log) {
          LocalStore.appendEmailLog(json.log);
          setEmailLogs(LocalStore.getEmailLogs());
        }
        return {
          sent: Boolean(json?.sent),
          status: String(json?.status || (res.ok ? 'sent' : 'failed')),
          log: json?.log,
          error: json?.log?.error_message || json?.error,
          domainWarning: json?.domainWarning,
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Email request failed';
        return { sent: false, status: 'failed', error: message };
      }
    },
    []
  );

  const addTransaction = async (tx: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction> => {
    const created = LocalStore.addTransaction(tx);
    refreshData();
    return created;
  };

  const addBatchTransactions = async (
    txs: Omit<Transaction, 'id' | 'created_at'>[]
  ): Promise<Transaction[]> => {
    const created: Transaction[] = [];
    for (const tx of txs) {
      created.push(LocalStore.addTransaction(tx));
    }
    recordAuditLog({
      user_id: profile.id || 'student-demo-user',
      actor: 'user_approved',
      action: 'csv_batch_import',
      resource_type: 'transaction',
      details: { count: created.length },
      authorized: true,
    });
    refreshData();
    return created;
  };

  const updateTransaction = async (id: string, updates: Partial<Transaction>): Promise<Transaction | null> => {
    const updated = LocalStore.updateTransaction(id, updates);
    refreshData();
    return updated;
  };

  const deleteTransaction = async (id: string): Promise<boolean> => {
    const res = LocalStore.deleteTransaction(id);
    refreshData();
    return res;
  };

  const saveMonthlyBudget = async (amount: number): Promise<Budget> => {
    const b = LocalStore.saveBudget(getCurrentMonthString(), amount);
    refreshData();
    return b;
  };

  const saveCategoryBudgetLimit = async (cat: {
    category_id: string;
    category_name: string;
    category_icon?: string;
    category_color?: string;
    limit_amount: number;
  }): Promise<CategoryBudget[]> => {
    const currentBudget = LocalStore.getBudget(getCurrentMonthString());
    const current = LocalStore.getCategoryBudgets(currentBudget.id);
    const idx = current.findIndex(
      (c) => c.category_id === cat.category_id || c.category_name === cat.category_name
    );

    const updated = [...current];
    if (idx >= 0) {
      updated[idx] = {
        ...updated[idx],
        limit_amount: cat.limit_amount,
        updated_at: new Date().toISOString(),
      };
    } else {
      updated.push({
        id: `cb-${Date.now()}`,
        user_id: profile.id || 'student-demo-user',
        budget_id: currentBudget.id,
        category_id: cat.category_id,
        category_name: cat.category_name,
        category_icon: cat.category_icon,
        category_color: cat.category_color,
        limit_amount: cat.limit_amount,
        created_at: new Date().toISOString(),
      });
    }

    LocalStore.saveCategoryBudgets(updated);
    refreshData();
    return updated;
  };

  const addSavingsGoal = async (goal: Omit<SavingsGoal, 'id' | 'current_saved' | 'status'>): Promise<SavingsGoal> => {
    const g = LocalStore.addSavingsGoal(goal);
    refreshData();
    return g;
  };

  const contributeToGoal = async (
    goalId: string,
    amount: number,
    type: 'deposit' | 'withdrawal',
    note?: string
  ): Promise<SavingsGoal | null> => {
    const updated = LocalStore.contributeToGoal(goalId, amount, type, note);
    refreshData();
    return updated;
  };

  const addRecurringTransaction = async (rec: Omit<RecurringTransaction, 'id'>): Promise<RecurringTransaction> => {
    const r = LocalStore.addRecurring(rec);
    refreshData();
    return r;
  };

  const updateRecurringTransaction = async (
    id: string,
    updates: Partial<RecurringTransaction>
  ): Promise<RecurringTransaction | null> => {
    const r = LocalStore.updateRecurring(id, updates);
    refreshData();
    return r;
  };

  const deleteRecurringTransaction = async (id: string): Promise<void> => {
    LocalStore.deleteRecurring(id);
    refreshData();
  };

  const addCustomCategory = async (cat: Omit<Category, 'id'>): Promise<Category> => {
    const c = LocalStore.addCategory(cat);
    refreshData();
    return c;
  };

  const deleteCustomCategory = async (id: string): Promise<void> => {
    LocalStore.deleteCategory(id);
    refreshData();
  };

  const markNotificationRead = (id: string) => {
    LocalStore.markNotificationRead(id);
    refreshData();
  };

  const markAllNotificationsRead = () => {
    LocalStore.markAllNotificationsRead();
    refreshData();
  };

  const updateProfile = (updates: Partial<Profile>) => {
    const updated = LocalStore.updateProfile(updates);
    setProfile(updated);
  };

  const updatePreferences = (updates: Partial<UserPreferences>) => {
    const updated = LocalStore.updatePreferences(updates);
    setPreferences(updated);
  };

  const addAutomationRule = (
    rule: Omit<AutomationRule, 'id' | 'created_at' | 'trigger_count'>
  ): AutomationRule => {
    const newRule: AutomationRule = {
      ...rule,
      id: `rule-${Date.now()}`,
      trigger_count: 0,
      created_at: new Date().toISOString(),
    };
    const next = [newRule, ...LocalStore.getAutomationRules()];
    LocalStore.saveAutomationRules(next);
    recordAuditLog({
      user_id: profile.id || 'student-demo-user',
      actor: 'user_approved',
      action: 'create_automation_rule',
      resource_type: 'automation_rule',
      resource_id: newRule.id,
      details: { name: newRule.name, trigger: newRule.trigger_type },
      authorized: true,
    });
    refreshData();
    return newRule;
  };

  const updateAutomationRule = (id: string, updates: Partial<AutomationRule>) => {
    const next = LocalStore.getAutomationRules().map((r) =>
      r.id === id ? { ...r, ...updates, updated_at: new Date().toISOString() } : r
    );
    LocalStore.saveAutomationRules(next);
    refreshData();
  };

  const toggleAutomationRule = (id: string) => {
    const next = LocalStore.getAutomationRules().map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled, updated_at: new Date().toISOString() } : r
    );
    LocalStore.saveAutomationRules(next);
    refreshData();
  };

  const deleteAutomationRule = (id: string) => {
    const next = LocalStore.getAutomationRules().filter((r) => r.id !== id);
    LocalStore.saveAutomationRules(next);
    refreshData();
  };

  const queuePendingAction = (
    action: Omit<PendingAiAction, 'id' | 'created_at' | 'status'>
  ): PendingAiAction => {
    const created: PendingAiAction = {
      ...action,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    const next = [created, ...LocalStore.getPendingActions()];
    LocalStore.savePendingActions(next);
    refreshData();
    return created;
  };

  const approvePendingAction = async (
    actionOrId: string | Omit<PendingAiAction, 'id' | 'created_at' | 'status'>
  ) => {
    let target: PendingAiAction | Omit<PendingAiAction, 'id' | 'created_at' | 'status'> | undefined;
    let actionId: string | null = null;

    if (typeof actionOrId === 'string') {
      actionId = actionOrId;
      target = LocalStore.getPendingActions().find((a) => a.id === actionOrId);
    } else {
      target = actionOrId;
    }

    if (!target) return;
    const p = target.payload;

    if (target.action_type === 'add_transaction') {
      await addTransaction({
        user_id: profile.id || 'student-demo-user',
        type: (p.type as TransactionType) || 'expense',
        amount: Number(p.amount) || 0,
        category_name: String(p.category_name || 'Other Expenses'),
        category_icon: String(p.category_icon || 'Tag'),
        category_color: String(p.category_color || '#10b981'),
        payment_method: (p.payment_method as PaymentMethod) || 'UPI',
        date: String(p.date || getTodayDateString()),
        merchant: p.merchant ? String(p.merchant) : undefined,
        description: p.description ? String(p.description) : undefined,
      });
    } else if (target.action_type === 'update_budget') {
      await saveMonthlyBudget(Number(p.total_budget) || 0);
    } else if (target.action_type === 'update_category_budget') {
      await saveCategoryBudgetLimit({
        category_id: String(p.category_id || 'custom'),
        category_name: String(p.category_name || 'Food & Canteen'),
        category_icon: p.category_icon ? String(p.category_icon) : undefined,
        category_color: p.category_color ? String(p.category_color) : undefined,
        limit_amount: Number(p.limit_amount) || 0,
      });
    } else if (target.action_type === 'delete_transaction' && p.transactionId) {
      await deleteTransaction(String(p.transactionId));
    } else if (target.action_type === 'create_savings_goal') {
      const months = Number(p.months) || 3;
      await addSavingsGoal({
        user_id: profile.id || 'student-demo-user',
        name: String(p.name || 'Student Savings Plan'),
        target_amount: Number(p.target_amount) || 5000,
        target_date: format(addMonths(new Date(), months), 'yyyy-MM-dd'),
        monthly_contribution: Number(p.monthly_contribution) || 1000,
        category: String(p.category || 'Savings'),
        color: String(p.color || '#10b981'),
      });
    } else if (target.action_type === 'create_rule') {
      addAutomationRule({
        user_id: profile.id || 'student-demo-user',
        name: String(p.name || 'Custom Rule'),
        description: String(p.description || ''),
        trigger_type: (p.trigger_type as AutomationRule['trigger_type']) || 'transaction_amount',
        condition: (p.condition as AutomationRule['condition']) || {},
        action_type: (p.action_type as AutomationRule['action_type']) || 'notify',
        enabled: true,
      });
    }

    if (actionId) {
      const next = LocalStore.getPendingActions().map((a) =>
        a.id === actionId ? { ...a, status: 'approved' as const, resolved_at: new Date().toISOString() } : a
      );
      LocalStore.savePendingActions(next);
    }

    recordAuditLog({
      user_id: profile.id || 'student-demo-user',
      actor: 'user_approved',
      action: `approved_${target.action_type}`,
      resource_type: target.action_type,
      resource_id: actionId || undefined,
      details: p,
      authorized: true,
    });

    refreshData();
  };

  const rejectPendingAction = (actionId: string) => {
    const target = LocalStore.getPendingActions().find((a) => a.id === actionId);
    const next = LocalStore.getPendingActions().map((a) =>
      a.id === actionId ? { ...a, status: 'rejected' as const, resolved_at: new Date().toISOString() } : a
    );
    LocalStore.savePendingActions(next);
    if (target) {
      recordAuditLog({
        user_id: profile.id || 'student-demo-user',
        actor: 'user_approved',
        action: `rejected_${target.action_type}`,
        resource_type: target.action_type,
        resource_id: actionId,
        details: target.payload,
        authorized: true,
      });
    }
    refreshData();
  };

  return (
    <DataContext.Provider
      value={{
        profile,
        preferences,
        transactions,
        categories,
        budget,
        categoryBudgets,
        savingsGoals,
        recurring,
        notifications,
        unreadNotificationCount,
        summary,
        forecast,
        anomalies,
        automationRules,
        automationRuns,
        pendingActions,
        auditLogs,
        usageLogs,
        generatedReports,
        emailLogs,
        ocrScanLogs,
        isOnline,
        pendingSyncCount,
        isLoading,
        isQuickAddOpen,
        openQuickAdd,
        closeQuickAdd,
        addTransaction,
        addBatchTransactions,
        updateTransaction,
        deleteTransaction,
        saveMonthlyBudget,
        saveCategoryBudgetLimit,
        addSavingsGoal,
        contributeToGoal,
        addRecurringTransaction,
        updateRecurringTransaction,
        deleteRecurringTransaction,
        addCustomCategory,
        deleteCustomCategory,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfile,
        updatePreferences,
        refreshData,
        runAutopilot,
        addAutomationRule,
        updateAutomationRule,
        toggleAutomationRule,
        deleteAutomationRule,
        queuePendingAction,
        approvePendingAction,
        rejectPendingAction,
        recordAiUsage,
        recordAuditLog,
        recordEmailLog,
        recordOcrScanLog,
        sendEmailNotification,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
