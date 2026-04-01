import { useNavigate } from 'react-router-dom';
import { useAuth } from '../authContext';
import { useEffect } from 'react';
import BrandLogo from '../components/BrandLogo';

export default function Welcome() {
  const nav = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user?.onboardingComplete) {
      nav('/chat', { replace: true });
    }
  }, [user, loading, nav]);

  return (
    <div className="wz-page">
      <div className="wz-card" style={{ textAlign: 'center' }}>
        <div className="wz-brand-row">
          <BrandLogo size="xl" />
        </div>
        <h1 className="wz-title">Wintozo</h1>
        <p className="wz-sub">Современный мессенджер с голосом, видео и битвой смайликов.</p>
        <button type="button" className="wz-btn" onClick={() => nav('/device')}>
          Начать
        </button>
      </div>
    </div>
  );
}
