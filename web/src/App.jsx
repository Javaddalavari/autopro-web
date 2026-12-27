import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Business from './pages/Business.jsx';
import RequestPage from './pages/Request.jsx';
import Signup from './pages/Signup.jsx';
import Login from './pages/Login.jsx';
import BusinessDashboard from './pages/BusinessDashboard.jsx';
import DriverDashboard from './pages/DriverDashboard.jsx';
import PartsMarketplace from './pages/PartsMarketplace.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import { useHashRoute } from './router.js';

export default function App() {
  const path = useHashRoute();

  if (path.startsWith('/admin-dashboard')) {
    return <Layout><AdminDashboard /></Layout>;
  }
  if (path.startsWith('/parts-marketplace')) {
    return <Layout><PartsMarketplace /></Layout>;
  }
  if (path.startsWith('/driver-dashboard')) {
    return <Layout><DriverDashboard /></Layout>;
  }
  if (path.startsWith('/business-dashboard')) {
    return <Layout><BusinessDashboard /></Layout>;
  }
  if (path.startsWith('/login')) {
    return <Layout><Login /></Layout>;
  }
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
