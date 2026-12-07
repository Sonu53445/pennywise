'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useData } from '@/components/providers/DataProvider';
import {
  Bot,
  Send,
  Sparkles,
  User,
  Loader2,
  ShieldCheck,
  RefreshCw,
  Check,
  X,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { AiChatMessage } from '@/lib/types/models';
import { PendingAiAction } from '@/lib/types/automation';
import { LocalStore } from '@/lib/storage/local-store';

type ChatItem = AiChatMessage & {
  proposedAction?: Omit<PendingAiAction, 'id' | 'created_at' | 'status'>;
  actionStatus?: 'pending' | 'confirmed' | 'queued' | 'cancelled';
  providerLabel?: string;
  safetyBlocked?: boolean;
};

function makeChatItem(
  prefix: string,
  role: ChatItem['role'],
  content: string,
  extra?: Omit<ChatItem, 'id' | 'role' | 'content' | 'created_at'>
): ChatItem {
  const uid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: `${prefix}-${uid}`,
    role,
    content,
    created_at: new Date().toISOString(),
    ...extra,
  };
}

const QUICK_QUESTIONS = [
  'How much did I spend this week?',
  'Add ₹250 for lunch.',
  'Create a monthly food budget of ₹3,000.',
  'How much can I safely spend today?',
  'Show my highest expenses this month.',
  'Remind me about my upcoming subscriptions.',
  'Help me save ₹5,000 in three months.',
  'Why am I spending more this month?',
];

export default function AiAssistantPage() {
  const {
    summary,
    profile,
    transactions,
    budget,
    categoryBudgets,
    categories,
    recurring,
    savingsGoals,
    preferences,
    approvePendingAction,
    queuePendingAction,
    recordAiUsage,
    recordAuditLog,
  } = useData();

  const [providerStatus, setProviderStatus] = useState<{
    activePrimary: string;
    hasExternalLlm: boolean;
  }>({ activePrimary: 'deterministic', hasExternalLlm: false });

  const [messages, setMessages] = useState<ChatItem[]>(() => {
    const saved = LocalStore.getChatHistory();
    if (saved.length > 0) return saved as ChatItem[];
    return [
      {
        id: 'welcome',
        role: 'assistant',
        content: `Hello ${profile.full_name?.split(' ')[0] || 'Sonu'}! I am **Penny AI**, your personal student finance assistant.\n\nI can analyze your real spending (₹${summary.totalExpenses.toLocaleString('en-IN')} MTD), answer questions, generate savings plans, or prepare expenses & budgets for your confirmation.`,
        created_at: new Date().toISOString(),
      },
    ];
  });

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setProviderStatus({
            activePrimary: d.activePrimary,
            hasExternalLlm: Boolean(d.hasExternalLlm),
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    LocalStore.saveChatHistory(messages);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleActionDecision = async (
    msgId: string,
    decision: 'confirmed' | 'queued' | 'cancelled'
  ) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.proposedAction) return;

    if (decision === 'confirmed') {
      await approvePendingAction(target.proposedAction);
    } else if (decision === 'queued') {
      queuePendingAction(target.proposedAction);
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionStatus: decision } : m))
    );
  };

  const handleSend = async (questionText?: string) => {
    const q = (questionText || input).trim();
    if (!q || isLoading) return;

    const userMsg = makeChatItem('user', 'user', q);

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: q,
          preferredProvider: preferences.preferred_ai_provider || 'auto',
          summary,
          profile,
          transactions: transactions.slice(0, 120),
          budget,
          categoryBudgets,
          categories,
          recurring,
          savingsGoals,
        }),
      });

      if (!res.ok) {
        throw new Error('Assistant API returned an error');
      }

      const data = await res.json();
      if (data.usage) {
        recordAiUsage(data.usage);
      }

      if (data.safetyBlocked) {
        recordAuditLog({
          user_id: profile.id || 'student-demo-user',
          actor: 'safety_guard',
          action: 'blocked_prohibited_financial_command',
          resource_type: 'ai_chat',
          details: { prompt: q },
          authorized: false,
        });
      }

      const assistantMsg = makeChatItem(
        'ai',
        'assistant',
        data.message ||
          'I reviewed your financial data, but could not format a reply. Please try again.',
        {
          proposedAction: data.proposedAction || undefined,
          actionStatus: data.proposedAction ? 'pending' : undefined,
          providerLabel: data.provider,
          safetyBlocked: Boolean(data.safetyBlocked),
        }
      );

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        makeChatItem(
          'ai-err',
          'assistant',
          'Unable to connect to the assistant service right now. Check your network or try again.'
        ),
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-12.5rem)] md:h-[calc(100vh-8.5rem)] max-h-[860px] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                PennyWise AI Assistant
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                <span>
                  {providerStatus.hasExternalLlm
                    ? `${providerStatus.activePrimary.toUpperCase()} + Ground-Truth`
                    : 'Ground-Truth Fact Engine'}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              Ask questions or give commands — financial changes always ask confirmation first
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            const resetMsg: ChatItem[] = [
              {
                id: 'welcome',
                role: 'assistant',
                content: 'Conversation cleared! Ask any question or give a finance command below.',
                created_at: new Date().toISOString(),
              },
            ];
            setMessages(resetMsg);
            LocalStore.saveChatHistory(resetMsg);
          }}
          title="Reset Conversation"
          className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                  isUser
                    ? 'bg-emerald-600 text-white'
                    : msg.safetyBlocked
                    ? 'bg-rose-600 text-white'
                    : 'bg-indigo-600 text-white shadow-xs'
                }`}
              >
                {isUser ? (
                  <User className="w-4 h-4" />
                ) : msg.safetyBlocked ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <Bot className="w-4 h-4" />
                )}
              </div>

              <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line shadow-xs ${
                    isUser
                      ? 'bg-emerald-600 text-white rounded-tr-none'
                      : msg.safetyBlocked
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 rounded-tl-none border border-rose-200 dark:border-rose-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-200/60 dark:border-slate-700/60'
                  }`}
                >
                  {msg.content}
                </div>

                {/* Inline Confirmation Card for Proposed Financial Actions */}
                {msg.proposedAction && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 shadow-sm space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {msg.proposedAction.title}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                        {msg.actionStatus === 'confirmed'
                          ? 'Approved & Saved'
                          : msg.actionStatus === 'queued'
                          ? 'Saved to Queue'
                          : msg.actionStatus === 'cancelled'
                          ? 'Cancelled'
                          : 'Confirmation Required'}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {msg.proposedAction.reason}
                    </p>

                    {msg.actionStatus === 'pending' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleActionDecision(msg.id, 'confirmed')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Confirm & Apply</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleActionDecision(msg.id, 'queued')}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Review Later</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleActionDecision(msg.id, 'cancelled')}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-slate-100 dark:bg-slate-800 p-3.5 rounded-2xl rounded-tl-none text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              <span>Evaluating data & intent safely...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Bar */}
      <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-900/70 border-t border-slate-100 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 shrink-0 px-1">
          <Sparkles className="w-3 h-3 text-indigo-500" /> Commands:
        </span>
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => handleSend(q)}
            className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 whitespace-nowrap transition-all cursor-pointer shadow-2xs"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Ask or command Penny AI (e.g. "Add ₹250 for lunch" or "How much did I spend this week?")'
          className="flex-1 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer transition-all active:scale-95"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
