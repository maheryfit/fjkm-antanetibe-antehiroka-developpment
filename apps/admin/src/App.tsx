import { Skeleton } from '@fjkm/ui';
import { Route, Routes } from 'react-router';
import { useTranslations } from 'use-intl';
import { Guard } from './auth/guard';
import { ForgotPage } from './features/auth/ForgotPage';
import { LoginPage } from './features/auth/LoginPage';
import { ProfilePage } from './features/auth/ProfilePage';
import { SetPasswordPage } from './features/auth/SetPasswordPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { DEPARTMENTS, FIAINANA, FIANGONANA, JUBILEES, MUSICIANS, PASTORS, PERSONS, PLACES } from './features/content/configs';
import { ResourcePage } from './features/content/ResourcePage';
import { LanguagesPage } from './features/languages/LanguagesPage';
import { GlossaryPage } from './features/glossary/GlossaryPage';
import { LogsPage } from './features/logs/LogsPage';
import { MonitoringPage } from './features/monitoring/MonitoringPage';
import { RolesPage } from './features/roles/RolesPage';
import { SECTIONS } from './features/shell/menu';
import { NotFoundPage, SectionPage } from './features/shell/pages';
import { Shell } from './features/shell/Shell';
import { TranslationsPage } from './features/translations/TranslationsPage';
import { UsersPage } from './features/users/UsersPage';

const SCREENS = {
  home: <DashboardPage />,
  persons: <ResourcePage config={PERSONS} />,
  pastors: <ResourcePage config={PASTORS} />,
  musicians: <ResourcePage config={MUSICIANS} />,
  fiainana: <ResourcePage config={FIAINANA} />,
  fiangonana: <ResourcePage config={FIANGONANA} />,
  departments: <ResourcePage config={DEPARTMENTS} />,
  jubilees: <ResourcePage config={JUBILEES} />,
  places: <ResourcePage config={PLACES} />,
  translations: <TranslationsPage />,
  glossary: <GlossaryPage />,
  languages: <LanguagesPage />,
  logs: <LogsPage />,
  users: <UsersPage />,
  roles: <RolesPage />,
  monitor: <MonitoringPage />,
} as const;

export function App() {
  const t = useTranslations('common');
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot" element={<ForgotPage />} />
      <Route path="/reset" element={<SetPasswordPage purpose="reset" />} />
      <Route path="/invitation" element={<SetPasswordPage purpose="invitation" />} />
      <Route
        element={
          <Guard pending={<Skeleton variant="page" label={t('loading')} />}>
            <Shell />
          </Guard>
        }
      >
        {SECTIONS.map((section) => (
          <Route key={section.path} path={section.path} element={<SectionPage key={section.path} section={section}>{SCREENS[section.label]}</SectionPage>} />
        ))}
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
