import type { Session, User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { cancelAllReminders } from '@/lib/notifications';
import { clearOfflineQueue } from '@/lib/offline-queue';
import { registerPushToken, unregisterCurrentPushToken } from '@/lib/push';
import { clearPersistedQueryCache } from '@/lib/query-cache';
import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isRecoveringPassword: boolean;
  setIsRecoveringPassword: (value: boolean) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session?.user?.id) {
          registerPushToken(data.session.user.id).catch(() => {});
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveringPassword(true);
      }
      setSession(nextSession ?? null);
      if (event === 'SIGNED_IN' && nextSession?.user?.id) {
        registerPushToken(nextSession.user.id).catch(() => {});
      }
      if (event === 'SIGNED_OUT') {
        setIsRecoveringPassword(false);
        queryClient.clear();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    const prevUserId = session?.user?.id;
    await unregisterCurrentPushToken(prevUserId);
    await cancelAllReminders();
    if (prevUserId) {
      await clearOfflineQueue(prevUserId);
      await clearPersistedQueryCache(prevUserId);
    }
    const { error } = await supabase.auth.signOut();
    queryClient.clear();
    setIsRecoveringPassword(false);
    if (error) {
      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        isRecoveringPassword,
        setIsRecoveringPassword,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
