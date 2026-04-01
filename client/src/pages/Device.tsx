import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../authContext';
import BrandLogo from '../components/BrandLogo';

export default function Device() {
  const nav = useNavigate();
  const { user, refresh } = useAuth();
  const [sel, setSel] = useState(user?.device || 'web');

  async function goAuth(mode: 'login' | 'register') {
    if (user) {
      try {
        await api('/api/auth/me', { method: 'PATCH', json: { device: sel } });
        await refresh();
      } catch {
        /* ignore */
      }
    }
    nav('/auth', { state: { device: sel, mode } });
  }

  async function next() {
    if (user) {
      try {
        await api('/api/auth/me', { method: 'PATCH', json: { device: sel } });
        await refresh();
      } catch {
        /* ignore */
      }
    }
    nav('/auth', { state: { device: sel } });
  }

  return (
    <div className="wz-page">
      <div className="wz-card">
        <div className="wz-brand-row">
          <BrandLogo size="md" />
        </div>
        <h1 className="wz-title">Устройство</h1>
        <p className="wz-sub">Где вы чаще всего будете пользоваться Wintozo?</p>
        <div className="wz-grid" style={{ marginBottom: '1.25rem' }}>
          {[
            { id: 'web', label: 'Веб' },
            { id: 'mobile', label: 'Телефон' },
            { id: 'desktop', label: 'ПК' },
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              className={`wz-chip ${sel === d.id ? 'wz-chip-active' : ''}`}
              onClick={() => setSel(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>
        <p className="wz-sub" style={{ marginBottom: '0.75rem' }}>
          Уже зарегистрированы?
        </p>
        <div className="wz-row" style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            className="wz-btn"
            style={{ flex: 1 }}
            onClick={() => void goAuth('login')}
          >
            Да — войти
          </button>
          <button
            type="button"
            className="wz-btn wz-btn-ghost"
            style={{ flex: 1 }}
            onClick={() => void goAuth('register')}
          >
            Нет — регистрация
          </button>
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
