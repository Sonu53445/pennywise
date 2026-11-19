'use client';

import React, { useState } from 'react';
import { useData } from '@/components/providers/DataProvider';
import { 
  Trophy, 
  Flame, 
  Target, 
  Award, 
  Zap, 
  ShieldCheck, 
  Crown, 
  Receipt, 
  Coins, 
  Scan, 
  Bot,
  CheckCircle2,
  Lock,
  Sparkles
} from 'lucide-react';
import { LocalStore } from '@/lib/storage/local-store';
import { formatINR } from '@/lib/utils/currency';

const BADGE_ICONS: Record<string, React.ElementType> = {
  Receipt,
  Coins,
  Target,
  Flame,
  Zap,
  Crown,
  ShieldCheck,
  Scan,
  Trophy,
  Bot,
};

export default function AchievementsPage() {
  const { profile } = useData();
  const achievements = LocalStore.getAchievements();
  const challenges = LocalStore.getChallenges();

  const [activeTab, setActiveTab] = useState<'achievements' | 'challenges' | 'leaderboard'>('achievements');

  const unlockedCount = achievements.filter(a => a.unlocked).length;
  const totalPoints = achievements.filter(a => a.unlocked).reduce((sum, a) => sum + a.points, 0);

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'gold': return 'from-amber-400 to-amber-600 text-amber-950 border-amber-300';
      case 'silver': return 'from-slate-200 to-slate-400 text-slate-800 border-slate-300';
      case 'platinum': return 'from-indigo-400 to-purple-600 text-white border-purple-400';
      default: return 'from-amber-700 to-amber-900 text-amber-100 border-amber-800'; // bronze
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>Student Financial Gamification</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Build lifelong money habits with streaks, rewards, and weekly student challenges
          </p>
        </div>

        {/* Streak & Points Pill */}
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center gap-1.5">
            <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
            <span>{profile.saving_streak || 5} Day Streak</span>
          </div>

          <div className="px-3 py-1.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 text-xs font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <span>{totalPoints} Points</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs max-w-fit">
        <button
          onClick={() => setActiveTab('achievements')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'achievements'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Badges & Achievements ({unlockedCount}/{achievements.length})
        </button>

        <button
          onClick={() => setActiveTab('challenges')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'challenges'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Weekly Challenges
        </button>

        <button
          onClick={() => setActiveTab('leaderboard')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Campus Honor Board (Opt-in)
        </button>
      </div>

      {/* TAB 1: ACHIEVEMENTS GRID */}
      {activeTab === 'achievements' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((ach) => {
            const IconComp = BADGE_ICONS[ach.badge_icon] || Award;
            const isUnlocked = ach.unlocked;

            return (
              <div
                key={ach.id}
                className={`p-5 rounded-2xl border transition-all flex items-start gap-4 ${
                  isUnlocked
                    ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/40 opacity-55'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs ${
                    isUnlocked
                      ? `bg-gradient-to-tr ${getTierColor(ach.tier)}`
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {isUnlocked ? <IconComp className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                      {ach.title}
                    </h3>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                      +{ach.points} pts
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {ach.description}
                  </p>
                  <div className="mt-2 text-[10px] font-semibold text-slate-400 capitalize">
                    {isUnlocked ? 'Unlocked' : 'Locked milestone'} • {ach.tier} tier
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: CHALLENGES */}
      {activeTab === 'challenges' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {challenges.map((c) => {
            const pct = Math.min(100, Math.round(((c.current_progress || 0) / (c.target_amount || 1)) * 100));

            return (
              <div
                key={c.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-wider">
                    {c.duration_days} Day Sprint
                  </span>
                  <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>+{c.reward_points} pts</span>
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {c.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {c.description}
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-500">Progress</span>
                    <span className="text-emerald-600 dark:text-emerald-400">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: LEADERBOARD (Privacy-Preserving) */}
      {activeTab === 'leaderboard' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Campus Financial Consistency Leaderboard
              </h3>
              <p className="text-xs text-slate-500">
                100% Privacy Preserving: Ranks consistency and habit streaks only. Real spending figures and balances are strictly confidential.
              </p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              IIT Delhi & Partner Campuses
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              { rank: 1, name: 'Priya K.', college: 'IIT Bombay', streak: 42, points: 680, isYou: false },
              { rank: 2, name: 'Arjun Sharma', college: 'IIT Delhi', streak: 5, points: totalPoints || 260, isYou: true },
              { rank: 3, name: 'Rohan V.', college: 'BITS Pilani', streak: 19, points: 420, isYou: false },
              { rank: 4, name: 'Ananya S.', college: 'DU - SRCC', streak: 14, points: 310, isYou: false },
              { rank: 5, name: 'Karthik N.', college: 'NIT Trichy', streak: 9, points: 290, isYou: false },
            ].map((entry) => (
              <div
                key={entry.rank}
                className={`py-3 px-2 flex items-center justify-between ${
                  entry.isYou ? 'bg-emerald-50/60 dark:bg-emerald-950/40 rounded-xl font-bold' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`w-6 text-center font-black ${entry.rank === 1 ? 'text-amber-500' : 'text-slate-400'}`}>
                    #{entry.rank}
                  </span>
                  <div>
                    <span className="text-slate-900 dark:text-white">
                      {entry.name} {entry.isYou && '(You)'}
                    </span>
                    <span className="text-[11px] text-slate-400 block font-normal">
                      {entry.college}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 fill-amber-500" />
                    <span>{entry.streak}d streak</span>
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 font-bold">
                    {entry.points} pts
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
