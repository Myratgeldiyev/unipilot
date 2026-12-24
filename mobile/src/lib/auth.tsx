import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { clearQueryCache } from './query-client';
import { supabase } from './supabase';

const SessionContext = createContext<{ session: Session | null; isLoading: boolean } | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // Never show one account's cached data to the next one.
      if (event === 'SIGNED_OUT') clearQueryCache();
      setSession(nextSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext.Provider value={{ session, isLoading }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return value;
}

export function displayNameOf(session: Session | null): string | null {
  const name = session?.user.user_metadata?.display_name;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

type AuthResult = { error: string | null; needsEmailConfirmation?: boolean };

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return { error: error?.message ?? null };
}

export async function signUp(name: string, email: string, password: string): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: name.trim() } },
  });
  if (error) return { error: error.message };
  // A null session means the project still requires email confirmation.
  return { error: null, needsEmailConfirmation: !data.session };
}

export async function signOut() {
  await supabase.auth.signOut();
}
