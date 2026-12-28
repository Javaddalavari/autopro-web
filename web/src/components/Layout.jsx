import { useEffect } from 'react';
import { signOut } from '../lib/auth.js';
import { useSession } from '../lib/useSession.js';
import { useHashRoute } from '../router.js';

const links = [
  { href: '#/', label: 'جست‌وجوی کسب‌وکار', match: (p) => p === '/' || p.startsWith('/business') },
  { href: '#/request', label: 'ثبت درخواست', match: (p) => p.startsWith('/request') },
  { href: '#/parts-marketplace', label: 'بازار قطعات', match: (p) => p.startsWith('/parts-marketplace') },
  { href: '#/signup', label: 'ثبت‌نام کسب‌وکار', match: (p) => p.startsWith('/signup') },
  { href: '#/about', label: 'درباره ما', match: (p) => p === '/about' },
  { href: '#/contact', label: 'تماس با ما', match: (p) => p === '/contact' },
];

export default function Layout({ children }) {
  const path = useHashRoute();
  const { phone, authenticated } = useSession();

  useEffect(() => {
    if (path === '/about' || path === '/contact') {
      window.setTimeout(() => document.getElementById(path.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
    }
  }, [path]);

  const logout = async () => {
    await signOut();
  };

  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="logo" href="#/"><div className="mark">🔧</div>همراه مکانیک</a>
          <nav className="nav-links">
            {links.map((l) => (
              <a key={l.href} href={l.href} className={l.match(path) ? 'active' : ''}>{l.label}</a>
            ))}
          </nav>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {authenticated ? (
              <>
                <a className="btn btn-ghost" href="#/driver-dashboard">پنل راننده</a>
                <a className="btn btn-ghost" href="#/business-dashboard">پنل کسب‌وکار</a>
                <a className="btn btn-ghost" href="#/admin-dashboard">مدیریت</a>
                <span className="user-phone" dir="ltr">{phone}</span>
                <button className="btn btn-ghost" type="button" onClick={logout}>خروج</button>
              </>
            ) : (
              <>
                <a className="btn btn-ghost" href="#/login">ورود</a>
                <a className="btn btn-o" href="#/signup">ثبت‌نام</a>
              </>
            )}
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer>
        <div className="wrap foot">
          <div>© همراه مکانیک — نسخه‌ی وب</div>
          <div><a href="#/about">درباره ما</a> · <a href="#/contact">تماس با ما</a> · <a href="#/login">پشتیبانی</a></div>
        </div>
      </footer>
    </>
  );
}
