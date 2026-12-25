import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/DashboardPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { DrivesPage } from '@/pages/DrivesPage';
import { RegistrationsPage } from '@/pages/RegistrationsPage';
import { InterviewsPage } from '@/pages/InterviewsPage';
import { TrainingPage } from '@/pages/TrainingPage';
import { OffersPage } from '@/pages/OffersPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useCampusStore } from '@/store/useCampusStore';

export function App() {
  const theme = useCampusStore((s) => s.settings.theme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/students" element={<StudentsPage />} />
          <Route path="/drives" element={<DrivesPage />} />
          <Route path="/registrations" element={<RegistrationsPage />} />
          <Route path="/interviews" element={<InterviewsPage />} />
          <Route path="/training" element={<TrainingPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
