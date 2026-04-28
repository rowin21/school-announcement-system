import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import EmergencyPage from './pages/EmergencyPage';
import EditEmergencyPage from './pages/EditEmergencyPage';
import DashboardPage from './pages/DashboardPage';
import BellsPage from './pages/BellsPage';
import EditBellPage from './pages/EditBellPage';
import NewBellPage from './pages/NewBellPage';
import SettingsPage from './pages/SettingsPage';
import EditFloorPage from './pages/EditFloorPage';
import NewFloorPage from './pages/NewFloorPage';
import EditGradePage from './pages/EditGradePage';
import NewGradePage from './pages/NewGradePage';
import EditSectionPage from './pages/EditSectionPage';
import NewSectionPage from './pages/NewSectionPage';
import Header from './components/Header';
import './index.css';

const Layout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans selection:bg-primary/20">
    <Header />
    <main className="flex-1 w-full container mx-auto px-4 py-6 md:py-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {children}
    </main>
    <footer className="border-t bg-white dark:bg-slate-950 py-8">
      <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col items-center md:items-start gap-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            School Announcement System
          </p>
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} All rights reserved.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <span className="flex items-center gap-2 px-3 py-1 bg-green-500/10 text-green-600 rounded-full text-xs">
            <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
            System Online
          </span>
        </div>
      </div>
    </footer>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<EmergencyPage />} />
          <Route path="/emergency/edit/:id" element={<EditEmergencyPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/bells" element={<BellsPage />} />
          <Route path="/bells/new" element={<NewBellPage />} />
          <Route path="/bells/edit/:id" element={<EditBellPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/floors/new" element={<NewFloorPage />} />
          <Route path="/settings/floors/edit/:id" element={<EditFloorPage />} />
          <Route path="/settings/grades/new" element={<NewGradePage />} />
          <Route path="/settings/grades/edit/:id" element={<EditGradePage />} />
          <Route path="/settings/sections/new" element={<NewSectionPage />} />
          <Route path="/settings/sections/edit/:id" element={<EditSectionPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
