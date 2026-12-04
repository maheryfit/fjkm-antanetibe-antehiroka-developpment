import { Route, Routes } from 'react-router';
import { useTranslations } from 'use-intl';
import { Guard } from './auth/guard';
import { ForgotPage } from './features/auth/ForgotPage';
import { LoginPage } from './features/auth/LoginPage';
import { SetPasswordPage } from './features/auth/SetPasswordPage';
import { SECTIONS } from './features/shell/menu';
import { NotFoundPage, SectionPage } from './features/shell/pages';
import { Shell } from './features/shell/Shell';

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
          <Guard pending={<p role="status">{t('loading')}</p>}>
            <Shell />
          </Guard>
        }
      >
        {SECTIONS.map((section) => (
          <Route key={section.path} path={section.path} element={<SectionPage section={section} />} />
        ))}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
