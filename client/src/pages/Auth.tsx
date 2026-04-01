import { useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api, type User } from '../api';
import { useAuth } from '../authContext';
import BrandLogo from '../components/BrandLogo';

export default function AuthPage() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { device?: string; mode?: 'login' | 'register' } };
  const { user, setUser, refresh } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(loc.state?.mode === 'register' ? 'register' : 'login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    const m = loc.state?.mode;
    if (m === 'login' || m === 'register') setMode(m);
  }, [loc.state?.mode]);

  useEffect(() => {
    if (!user) return;
    if (user.onboardingComplete) nav('/chat', { replace: true });
    else nav('/theme', { replace: true });
  }, [user, nav]);

  async function submit() {
    setErr('');
    try {
      if (mode === 'register') {
        const data = await api<{ user: User }>('/api/auth/register', {
          method: 'POST',
          json: {
            username,
            password,
            device: loc.state?.device || 'web',
          },
        });
        setUser(data.user);
      } else {
        const data = await api<{ user: User }>('/api/auth/login', {
          method: 'POST',
          json: { username, password },
        });
        setUser(data.user);
      }
      await refresh();
      nav('/theme');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Ошибка');
    }
  }

  return (
    <div className="wz-page">
      <div className="wz-card">
        <div className="wz-brand-row">
          <BrandLogo size="lg" />
        </div>
        <h1 className="wz-title">{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
        <p className="wz-sub">Уже есть аккаунт? Переключите режим ниже.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <input
            className="wz-input"
            placeholder="Имя пользователя"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
          />
          <input
            className="wz-input"
            placeholder="Пароль"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          {err ? <div className="wz-error">{err}</div> : null}
          <button type="button" className="wz-btn" onClick={submit}>
            {mode === 'login' ? 'Войти' : 'Создать аккаунт'}
          </button>
          <button
            type="button"
            className="wz-btn wz-btn-ghost"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Нет аккаунта — зарегистрироваться' : 'Уже зарегистрирован — войти'}
          </button>
        </div>
      </div>
    </div>
  );
}
