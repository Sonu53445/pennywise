'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

interface AuthContextType {
  user: User | null;
  session: unknown | null;
  isLoading: boolean;
  isConfigured: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<unknown | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();
  const isConfigured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = createClient();

    if (!supabase) {
      // Mock authenticated student session for local demo/development
      const localUser = localStorage.getItem('pw_auth_user');
      if (localUser) {
        try {
          setUser(JSON.parse(localUser));
        } catch {
          // ignore
        }
      } else {
        // Default demo student
        const defaultUser = {
          id: 'student-demo-user',
          email: 'sonu@college.edu',
          user_metadata: { full_name: 'Sonu' },
        } as unknown as User;
        setUser(defaultUser);
        localStorage.setItem('pw_auth_user', JSON.stringify(defaultUser));
      }
      setIsLoading(false);
      return;
    }

    // Live Supabase Auth
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithEmail = async (email: string, pass: string) => {
    const supabase = createClient();
    if (!supabase) {
      const demoUser = {
        id: `user-${Date.now()}`,
        email,
        user_metadata: { full_name: email.split('@')[0] },
      } as unknown as User;
      setUser(demoUser);
      localStorage.setItem('pw_auth_user', JSON.stringify(demoUser));
      return { error: null };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: pass,
    });
    return { error: error ? error.message : null };
  };

  const signUpWithEmail = async (email: string, pass: string, name: string) => {
    const supabase = createClient();
    if (!supabase) {
      const demoUser = {
        id: `user-${Date.now()}`,
        email,
        user_metadata: { full_name: name },
      } as unknown as User;
      setUser(demoUser);
      localStorage.setItem('pw_auth_user', JSON.stringify(demoUser));

      // Dispatch welcome email cleanly in background without blocking signup
      fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: email,
          recipientName: name,
          emailType: 'welcome',
          dedupeKey: `welcome-${email.toLowerCase()}`,
        }),
      }).catch(() => {});

      return { error: null };
    }

    const { error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { full_name: name },
      },
    });
    if (!error) {
      fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: email,
          recipientName: name,
          emailType: 'welcome',
          dedupeKey: `welcome-${email.toLowerCase()}`,
        }),
      }).catch(() => {});
    }
    return { error: error ? error.message : null };
  };

  const signInWithGoogle = async () => {
    const supabase = createClient();
    if (!supabase) {
      const demoUser = {
        id: 'google-student-user',
        email: 'google.student@college.edu',
        user_metadata: { full_name: 'Google Student', avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' },
      } as unknown as User;
      setUser(demoUser);
      localStorage.setItem('pw_auth_user', JSON.stringify(demoUser));
      return { error: null };
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    return { error: error ? error.message : null };
  };

  const resetPassword = async (email: string) => {
    const supabase = createClient();
    if (!supabase) {
      return { error: null };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
    localStorage.removeItem('pw_auth_user');
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isConfigured,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        resetPassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
