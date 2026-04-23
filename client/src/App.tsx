import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import EmergencyPage from './pages/EmergencyPage';
import DashboardPage from './pages/DashboardPage';
import BellsPage from './pages/BellsPage';
import SettingsPage from './pages/SettingsPage';
import './styles/globals.css';

const Sidebar = () => (
  <aside style={{
    width: 'var(--sidebar-width)',
    height: '100vh',
    position: 'fixed',
    left: 0,
    top: 0,
    backgroundColor: 'var(--surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 0'
  }}>
    <h1 style={{ padding: '0 24px', marginBottom: '32px', color: 'var(--primary)' }}>PA System</h1>
    <nav style={{ display: 'flex', flexDirection: 'column' }}>
      <SidebarLink to="/" label="Emergency" />
      <SidebarLink to="/dashboard" label="Dashboard" />
      <SidebarLink to="/bells" label="Bell Schedules" />
      <SidebarLink to="/settings" label="Settings" />
    </nav>
  </aside>
);

const SidebarLink = ({ to, label }: { to: string, label: string }) => (
  <NavLink 
    to={to} 
    style={({ isActive }) => ({
      padding: '12px 24px',
      textDecoration: 'none',
      color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
      backgroundColor: isActive ? '#eff6ff' : 'transparent',
      fontWeight: isActive ? '600' : '400',
      borderLeft: isActive ? '4px solid var(--primary)' : '4px solid transparent'
    })}
  >
    {label}
  </NavLink>
);

const Layout = ({ children }: { children: React.ReactNode }) => (
  <div style={{ display: 'flex' }}>
    <Sidebar />
    <main style={{ 
      marginLeft: 'var(--sidebar-width)', 
      width: 'calc(100% - var(--sidebar-width))',
      padding: '40px',
      minHeight: '100vh'
    }}>
      {children}
    </main>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<EmergencyPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/bells" element={<BellsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
