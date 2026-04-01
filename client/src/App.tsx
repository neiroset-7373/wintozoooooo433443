import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './authContext';
import './themes.css';
import './ui.css';
import Welcome from './pages/Welcome';
import Device from './pages/Device';
import AuthPage from './pages/Auth';
import ThemePick from './pages/ThemePick';
import EmojiPick from './pages/EmojiPick';
import Chat from './pages/Chat';
import { useEffect } from 'react';
import BrandLogo from './components/BrandLogo';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="wz-page theme-dark" style={{ justifyContent: 'center', gap: '1.25rem' }}>
        <BrandLogo size="lg" />
        <div className="wz-spinner" />
      </div>
    );
  }
  if (user) {
    if (!user.onboardingComplete) {
      return <Navigate to="/theme" replace />;
    }
    return <Navigate to="/chat" replace />;
  }
  return <Navigate to="/welcome" replace />;
}

function BodyTheme() {
  const { user } = useAuth();
  const loc = useLocation();
  useEffect(() => {
    const t = user?.theme || 'dark';
    document.body.className = `theme-${t}`;
  }, [user?.theme, loc.pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <BodyTheme />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/device" element={<Device />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/theme" element={<ThemePick />} />
        <Route path="/emoji" element={<EmojiPick />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </>
  );
}
