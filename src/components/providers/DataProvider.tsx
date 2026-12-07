'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
  DashboardSummary 
} from '@/lib/types/models';
import { LocalStore } from '@/lib/storage/local-store';
import { calculateDashboardSummary } from '@/lib/utils/calculations';
import { getCurrentMonthString } from '@/lib/utils/dates';
import { getPendingSyncCount } from '@/lib/storage/indexed-db';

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
  summary: DashboardSummary;
  isOnline: boolean;
  pendingSyncCount: number;
  isLoading: boolean;
  isQuickAddOpen: boolean;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;
  
  // Actions
  addTransaction: (tx: Omit<Transaction, 'id' | 'created_at'>) => Promise<Transaction>;
  updateTransaction: (id: string, updates: Partial<Transaction>) => Promise<Transaction | null>;
  deleteTransaction: (id: string) => Promise<boolean>;
  saveMonthlyBudget: (amount: number) => Promise<Budget>;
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
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile>(() => LocalStore.getProfile());
  const [preferences, setPreferences] = useState<UserPreferences>(() => LocalStore.getPreferences());
  const [transactions, setTransactions] = useState<Transaction[]>(() => LocalStore.getTransactions());
  const [categories, setCategories] = useState<Category[]>(() => LocalStore.getCategories());
  const [budget, setBudget] = useState<Budget | null>(() => LocalStore.getBudget(getCurrentMonthString()));
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>(() => 
    budget ? LocalStore.getCategoryBudgets(budget.id) : []
  );
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>(() => LocalStore.getSavingsGoals());
  const [recurring, setRecurring] = useState<RecurringTransaction[]>(() => LocalStore.getRecurringTransactions());
  const [notifications, setNotifications] = useState<Notification[]>(() => LocalStore.getNotifications());
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);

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

    getPendingSyncCount().then(setPendingSyncCount).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOnline(navigator.onLine);
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      // Register service worker if supported
      if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(err => {
          console.warn('SW registration skipped:', err);
        });
      }

      refreshData();

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, [refreshData]);

  // Compute live summary from database / storage values
  const summary = calculateDashboardSummary(
    transactions,
    budget,
    savingsGoals,
    recurring,
    getCurrentMonthString()
  );

  const unreadNotificationCount = notifications.filter(n => !n.is_read).length;

  const addTransaction = async (tx: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction> => {
    const created = LocalStore.addTransaction(tx);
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

  const addSavingsGoal = async (goal: Omit<SavingsGoal, 'id' | 'current_saved' | 'status'>): Promise<SavingsGoal> => {
    const g = LocalStore.addSavingsGoal(goal);
    refreshData();
    return g;
  };

  const contributeToGoal = async (goalId: string, amount: number, type: 'deposit' | 'withdrawal', note?: string): Promise<SavingsGoal | null> => {
    const updated = LocalStore.contributeToGoal(goalId, amount, type, note);
    refreshData();
    return updated;
  };

  const addRecurringTransaction = async (rec: Omit<RecurringTransaction, 'id'>): Promise<RecurringTransaction> => {
    const r = LocalStore.addRecurring(rec);
    refreshData();
    return r;
  };

  const updateRecurringTransaction = async (id: string, updates: Partial<RecurringTransaction>): Promise<RecurringTransaction | null> => {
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
        isOnline,
        pendingSyncCount,
        isLoading,
        isQuickAddOpen,
        openQuickAdd,
        closeQuickAdd,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        saveMonthlyBudget,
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
