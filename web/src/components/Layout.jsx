import { useHashRoute } from '../router.js';

const links = [
  { href: '#/', label: 'جست‌وجوی کسب‌وکار', match: (p) => p === '/' || p.startsWith('/business') },
  { href: '#/request', label: 'ثبت درخواست', match: (p) => p.startsWith('/request') },
  { href: '#/signup', label: 'ثبت‌نام کسب‌وکار', match: (p) => p.startsWith('/signup') },
];

export default function Layout({ children }) {
  const path = useHashRoute();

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
          <div style={{ display: 'flex', gap: 10 }}>
            <a className="btn btn-ghost" href="#/request">ورود</a>
            <a className="btn btn-o" href="#/signup">ثبت‌نام</a>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <footer>
        <div className="wrap foot">
          <div>© همراه مکانیک — نسخه‌ی وب</div>
          <div><a href="#/">قوانین</a> · <a href="#/">پشتیبانی</a> · <a href="#/">درباره ما</a></div>
        </div>
      </footer>
    </>
  );
}
