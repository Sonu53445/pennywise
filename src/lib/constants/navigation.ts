import {
  LayoutDashboard,
  Receipt,
  PieChart,
  Target,
  CalendarDays,
  Repeat,
  FileBarChart2,
  Bot,
  Trophy,
  Settings,
  Scan,
  Cpu,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  { name: 'Overview', href: '/', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: Receipt },
  { name: 'Budgets', href: '/budgets', icon: PieChart },
  { name: 'Savings Goals', href: '/savings', icon: Target },
  { name: 'Calendar', href: '/calendar', icon: CalendarDays },
  { name: 'Recurring', href: '/recurring', icon: Repeat },
  { name: 'Reports', href: '/reports', icon: FileBarChart2 },
  { name: 'AI Assistant', href: '/ai-assistant', icon: Bot, badge: 'Smart' },
  { name: 'AI Automation', href: '/automation', icon: Cpu, badge: 'Auto' },
  { name: 'Receipt Scanner', href: '/scanner', icon: Scan },
  { name: 'Achievements', href: '/achievements', icon: Trophy },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/transactions': {
    title: 'Transactions',
    subtitle: 'Track every campus expense & deposit',
  },
  '/budgets': {
    title: 'Budgets & Limits',
    subtitle: 'Monthly, category & daily allowances',
  },
  '/savings': {
    title: 'Savings Goals',
    subtitle: 'Track targets & milestone contributions',
  },
  '/calendar': {
    title: 'Expense Calendar',
    subtitle: 'Daily spending & income breakdown',
  },
  '/recurring': {
    title: 'Recurring Bills',
    subtitle: 'Automated schedules & payment reminders',
  },
  '/reports': {
    title: 'Financial Reports',
    subtitle: 'Export PDF, Excel & CSV statements',
  },
  '/ai-assistant': {
    title: 'Penny AI Assistant',
    subtitle: 'Data-grounded student finance coach',
  },
  '/automation': {
    title: 'AI Automation & Forecasts',
    subtitle: 'Autopilot, rules, predictions & audit trail',
  },
  '/scanner': {
    title: 'AI Receipt Scanner',
    subtitle: 'Extract amounts & merchants from bills',
  },
  '/achievements': {
    title: 'Achievements & Streaks',
    subtitle: 'Campus badges & saving challenges',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'Profile, theme & data controls',
  },
};

export function getInitials(name?: string): string {
  if (!name) return 'S';
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
