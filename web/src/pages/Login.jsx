import { useEffect, useState } from 'react';
import { describeError, normalizePhone, sendOtp, verifyOtp, toLatinDigits } from '../lib/auth.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const RESEND_COOLDOWN_SECONDS = 90;

export default function Login() {
  const [step, setStep] = useState(0); // 0: شماره، 1: کد
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const sendCode = async (rawPhone) => {
    const normalized = normalizePhone(rawPhone);
    if (!normalized) {
      setError('شماره موبایل معتبر نیست. مثلاً: ۰۹۱۲۱۲۳۴۵۶۷');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await sendOtp(normalized);
      setPhone(normalized);
      setStep(1);
      setCode('');
      setCooldown(res?.cooldownSeconds || RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(describeError(e.code, e.payload));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    const normalized = toLatinDigits(code).replace(/\D/g, '');
    if (normalized.length !== 5) {
      setError('کد پنج‌رقمی را کامل وارد کنید.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await verifyOtp(phone, normalized);
      window.location.hash = '#/';
    } catch (e) {
      if (e.code === 'session_setup_failed') {
        setStep(0);
        setCode('');
      }
      setError(describeError(e.code, e.payload));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap login-wrap" style={{ maxWidth: 480 }}>
      <div className="login-visual"><SectionVisual type="driver" /></div>
      <h1 className="page-title" style={{ textAlign: 'center' }}>
        ورود / ثبت‌نام
      </h1>
      <p className="page-sub" style={{ textAlign: 'center' }}>
        با شماره موبایل وارد شوید؛ کد تأیید پیامک می‌شود.
      </p>

      <div className="panel">
        {step === 0 ? (
          <form onSubmit={(e) => { e.preventDefault(); sendCode(phone); }}>
            <label>شماره موبایل</label>
            <input
              dir="ltr"
              inputMode="tel"
              placeholder="09121234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
            />
            {error && <p className="form-error">{error}</p>}
            <button className="submit" type="submit" disabled={busy}>
              {busy ? 'در حال ارسال…' : 'دریافت کد تأیید'}
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); verify(); }}>
            <p style={{ fontSize: 14, color: 'var(--steel)', marginBottom: 12 }}>
              کد پنج‌رقمی پیامک‌شده به <b dir="ltr">{phone}</b> را وارد کنید.
            </p>
            <label>کد تأیید</label>
            <input
              dir="ltr"
              inputMode="numeric"
              maxLength={5}
              placeholder="-----"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
            />
            {error && <p className="form-error">{error}</p>}
            <button className="submit" type="submit" disabled={busy}>
              {busy ? 'در حال بررسی…' : 'ورود'}
            </button>
            <div className="row-btns">
              <button className="link-btn" type="button" onClick={() => { setStep(0); setError(''); }}>
                تغییر شماره
              </button>
              <button
                className="link-btn"
                type="button"
                disabled={cooldown > 0 || busy}
                onClick={() => sendCode(phone)}
              >
                {cooldown > 0
                  ? `ارسال مجدد کد (${cooldown.toLocaleString('fa-IR')} ثانیه)`
                  : 'ارسال مجدد کد'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
