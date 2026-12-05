import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase.js';

// هویت هر شماره یک ایمیل داخلی `phone@otp.hamrahmechanic.ir` است
// (قرارداد Edge Function verify-otp)؛ شماره از آن استخراج می‌شود.
export function useSession() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const phone = session?.user?.email?.split('@')[0] ?? null;
  return { session, loading, phone, authenticated: Boolean(session) };
}
