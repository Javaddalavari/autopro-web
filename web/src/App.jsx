import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Business from './pages/Business.jsx';
import RequestPage from './pages/Request.jsx';
import Signup from './pages/Signup.jsx';
import { useHashRoute } from './router.js';

export default function App() {
  const path = useHashRoute();

  if (path.startsWith('/request')) {
    return <Layout><RequestPage /></Layout>;
  }
  if (path.startsWith('/signup')) {
    return <Layout><Signup /></Layout>;
  }
  const m = path.match(/^\/business\/(\d+)/);
  if (m) {
    return <Layout><Business id={Number(m[1])} /></Layout>;
  }
  return <Layout><Home /></Layout>;
}
