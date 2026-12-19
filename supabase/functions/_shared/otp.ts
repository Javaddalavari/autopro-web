export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toLatinDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => {
    const p = PERSIAN_DIGITS.indexOf(d);
    if (p >= 0) return String(p);
    return String(ARABIC_DIGITS.indexOf(d));
  });
}

export function normalizePhone(raw: string): string | null {
  let p = toLatinDigits(String(raw ?? '')).replace(/[\s\-()]/g, '');
  if (p.startsWith('+98')) p = '0' + p.slice(3);
  else if (p.startsWith('0098')) p = '0' + p.slice(4);
  else if (p.startsWith('98') && p.length === 12) p = '0' + p.slice(2);
  else if (p.length === 10 && p.startsWith('9')) p = '0' + p;
  if (!/^09\d{9}$/.test(p)) return null;
  return p;
}

export function normalizeCode(raw: string): string | null {
  const c = toLatinDigits(String(raw ?? '')).replace(/\D/g, '');
  return /^\d{5}$/.test(c) ? c : null;
}

// Rejection sampling: keep only values below LIMIT (47,721 complete blocks of
// 90,000) so every five-digit code has exactly uniform probability 1/90,000.
// The do/while rejects ~1.08% of draws on average and never biases the output.
export function generateCode(): string {
  const RANGE = 90000;
  const LIMIT = Math.floor(2 ** 32 / RANGE) * RANGE;

  const bytes = new Uint32Array(1);

  do {
    crypto.getRandomValues(bytes);
  } while (bytes[0] >= LIMIT);

  return String((bytes[0] % RANGE) + 10000);
}

export function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashCode(code: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
