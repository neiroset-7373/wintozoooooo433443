import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../authContext';
import BrandLogo from '../components/BrandLogo';

const THEMES: { id: string; label: string }[] = [
  { id: 'dark', label: 'Тёмная' },
  { id: 'neon', label: 'Неоновая' },
  { id: 'pink', label: 'Розовая' },
  { id: 'light', label: 'Светлая' },
  { id: 'banana', label: 'Банановая' },
  { id: 'forest', label: 'Лесная' },
  { id: 'acid', label: 'Кислотная' },
  { id: 'white', label: 'Белая' },
];

export default function ThemePick() {
  const nav = useNavigate();
  const { user, refresh } = useAuth();
  const [sel, setSel] = useState(user?.theme || 'dark');

  useEffect(() => {
    if (!user) {
      nav('/auth', { replace: true });
    }
  }, [user, nav]);

  useEffect(() => {
    document.body.className = `theme-${sel}`;
  }, [sel]);

  async function next() {
    if (!user) return;
    try {
      await api('/api/auth/me', { method: 'PATCH', json: { theme: sel } });
      await refresh();
    } catch {
      /* ignore */
    }
    nav('/emoji');
  }

  if (!user) return null;

  return (
    <div className="wz-page">
      <div className="wz-card">
        <div className="wz-brand-row">
          <BrandLogo size="md" />
        </div>
        <h1 className="wz-title">Тема</h1>
        <p className="wz-sub">Выберите оформление — только цвета, макет тот же.</p>
        <div className="wz-grid" style={{ marginBottom: '1.25rem' }}>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`wz-chip ${sel === t.id ? 'wz-chip-active' : ''}`}
              onClick={() => setSel(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="wz-row">
          <button type="button" className="wz-btn wz-btn-ghost" onClick={() => nav(-1)}>
            Назад
          </button>
          <button type="button" className="wz-btn" style={{ flex: 1 }} onClick={next}>
            Далее
          </button>
        </div>
      </div>
    </div>
  );
}
