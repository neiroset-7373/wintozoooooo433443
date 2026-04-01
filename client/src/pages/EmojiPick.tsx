import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../authContext';
import BrandLogo from '../components/BrandLogo';

export default function EmojiPick() {
  const nav = useNavigate();
  const { user, refresh } = useAuth();
  const [list, setList] = useState<string[]>([]);
  const [sel, setSel] = useState(user?.emoji || '🙂');

  useEffect(() => {
    if (!user) {
      nav('/auth', { replace: true });
      return;
    }
    api<{ emojis: string[] }>('/api/emojis')
      .then((d) => setList(d.emojis))
      .catch(() => setList(['🙂']));
  }, [user, nav]);

  async function finish() {
    if (!user) return;
    try {
      await api('/api/auth/me', {
        method: 'PATCH',
        json: { emoji: sel, onboardingComplete: true },
      });
      await refresh();
    } catch {
      /* ignore */
    }
    nav('/chat');
  }

  if (!user) return null;

  return (
    <div className="wz-page">
      <div className="wz-card">
        <div className="wz-brand-row">
          <BrandLogo size="md" />
        </div>
        <h1 className="wz-title">Смайлик</h1>
        <p className="wz-sub">Обязательный выбор — хранится на сервере.</p>
        <div
          className="wz-grid"
          style={{ marginBottom: '1.25rem', gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))' }}
        >
          {list.map((e) => (
            <button
              key={e}
              type="button"
              className={`wz-chip ${sel === e ? 'wz-chip-active' : ''}`}
              style={{ fontSize: '1.75rem' }}
              onClick={() => setSel(e)}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="wz-row">
          <button type="button" className="wz-btn wz-btn-ghost" onClick={() => nav(-1)}>
            Назад
          </button>
          <button type="button" className="wz-btn" style={{ flex: 1 }} onClick={finish}>
            В Wintozo
          </button>
        </div>
      </div>
    </div>
  );
}
