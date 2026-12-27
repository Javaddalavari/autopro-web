import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase.js';

// A late getSession result must not overwrite a newer auth event.
export function useSession() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;
    let authEventSeen = false;

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventSeen = true;
      if (!active) return;
      setSession(nextSession);
      setLoading(false);
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active || authEventSeen) return;
        if (error) console.warn('Session restore failed:', error.message);
        setSession(data?.session ?? null);
        setLoading(false);
      })
      .catch((error) => {
        if (!active || authEventSeen) return;
        console.warn('Session restore failed:', error?.message || 'Unknown error');
        setSession(null);
        setLoading(false);
      });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const phone = session?.user?.email?.split('@')[0] ?? null;
  return { session, loading, phone, authenticated: Boolean(session) };
}
