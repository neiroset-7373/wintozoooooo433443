import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import './chat.css';
import { useAuth } from '../authContext';
import { useWintozoSocket, type WsIncoming } from '../useWintozoSocket';
import { displayUsername } from '../display';
import BrandLogo from '../components/BrandLogo';

function ChatMessageBody({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split('\n');
  return (
    <div className="chat-text">
      {lines.map((line, li) => (
        <div key={li} className="chat-text-line">
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, pi) =>
            part.startsWith('**') && part.endsWith('**') ? (
              <strong key={pi}>{part.slice(2, -2)}</strong>
            ) : (
              <span key={pi}>{part}</span>
            )
          )}
        </div>
      ))}
    </div>
  );
}

type Channel = { id: string; name: string; emoji: string };
type PubUser = {
  id: number;
  username: string;
  emoji: string;
  role: string;
  lastActive?: string;
  emojiBattle?: { points: number; badges: string[] };
};
type Msg = {
  id: number;
  fromUserId: number;
  toUserId?: number;
  channelId?: string;
  type: string;
  text: string;
  attachmentUrl?: string;
  createdAt: string;
  from: { id: number; username: string; emoji: string; role: string } | null;
};

export default function Chat() {
  const nav = useNavigate();
  const { user, refresh, setUser } = useAuth();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [users, setUsers] = useState<PubUser[]>([]);
  const [tab, setTab] = useState<'channels' | 'people'>('channels');
  const [channelId, setChannelId] = useState<string | null>('spidi_chat');
  const [peerId, setPeerId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [subOpen, setSubOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const [callState, setCallState] = useState<'idle' | 'calling' | 'in' | 'incoming'>('idle');
  const [callRemote, setCallRemote] = useState<number | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);

  const routeRef = useRef({ channelId, peerId });
  routeRef.current = { channelId, peerId };

  const sendRef = useRef<(p: Record<string, unknown>) => void>(() => {});

  async function ensurePc(remotePeer: number) {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    pc.ontrack = (ev) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = ev.streams[0];
      }
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate && remotePeer) {
        sendRef.current({ type: 'call:ice-candidate', targetUserId: remotePeer, candidate: ev.candidate });
      }
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    localStreamRef.current = stream;
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
    pcRef.current = pc;
    return pc;
  }

  const handleWs = useCallback(
    (msg: WsIncoming) => {
      const { channelId: ch, peerId: pr } = routeRef.current;
      if (msg.type === 'message' && msg.message) {
        const m = msg.message as Msg;
        if (msg.channelId && msg.channelId === ch) {
          setMessages((prev) => [...prev, m]);
        }
        if (msg.dm && pr != null && (m.fromUserId === pr || m.toUserId === pr)) {
          setMessages((prev) => [...prev, m]);
        }
      }
      if (msg.type === 'typing') {
        const t = msg as { username?: string; channelId?: string | null; toUserId?: number | null };
        if (t.channelId && t.channelId === ch) {
          setTyping(t.username || '…');
          window.setTimeout(() => setTyping(null), 2200);
        }
        if (t.toUserId != null && user && t.toUserId === user.id && pr != null && t.channelId == null) {
          setTyping(t.username || '…');
          window.setTimeout(() => setTyping(null), 2200);
        }
      }
      if (
        msg.type === 'call:start' ||
        msg.type === 'call:offer' ||
        msg.type === 'call:answer' ||
        msg.type === 'call:ice-candidate'
      ) {
        void (async () => {
          const data = msg as Record<string, unknown>;
          if (!user) return;
          const t = data.type as string;
          const from = data.fromUserId as number | undefined;
          const target = data.targetUserId as number | undefined;

          if (t === 'call:start' && from && from !== user.id) {
            setCallRemote(from);
            setCallState('incoming');
          }

          if (t === 'call:offer' && data.sdp) {
            if (!pcRef.current) {
              await ensurePc(from || target || 0);
            }
            const pc = pcRef.current!;
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
            const ans = await pc.createAnswer();
            await pc.setLocalDescription(ans);
            sendRef.current({
              type: 'call:answer',
              targetUserId: from,
              sdp: pc.localDescription,
            });
            setCallState('in');
          }

          if (t === 'call:answer' && data.sdp && pcRef.current) {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
            setCallState('in');
          }

          if (t === 'call:ice-candidate' && data.candidate && pcRef.current) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(data.candidate as RTCIceCandidateInit));
            } catch {
              /* ignore */
            }
          }
        })();
      }
    },
    [user]
  );

  const { send, onlineIds } = useWintozoSocket(!!user, handleWs);

  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  async function startCall() {
    if (!peerId || !user) return;
    setCallRemote(peerId);
    setCallState('calling');
    sendRef.current({ type: 'call:start', targetUserId: peerId });
    const pc = await ensurePc(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendRef.current({ type: 'call:offer', targetUserId: peerId, sdp: pc.localDescription });
  }

  function endCall() {
    if (callRemote != null) sendRef.current({ type: 'call:end', targetUserId: callRemote });
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    setCallState('idle');
    setCallRemote(null);
  }

  useEffect(() => {
    if (!user) {
      nav('/welcome');
      return;
    }
    if (!user.onboardingComplete) {
      nav('/theme');
    }
  }, [user, nav]);

  useEffect(() => {
    if (!user) return;
    if (!user.subscriptionOfferSeen) {
      setSubOpen(true);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api<{ channels: Channel[] }>('/api/channels')
      .then((d) => setChannels(d.channels))
      .catch(() => {});
    api<{ users: PubUser[] }>('/api/users')
      .then((d) => setUsers(d.users.filter((u) => u.id !== user.id)))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    async function load() {
      try {
        if (channelId && !peerId) {
          const res = await api<{ messages: Msg[] }>(`/api/messages/channel/${channelId}`);
          setMessages(res.messages);
        } else if (peerId) {
          const res = await api<{ messages: Msg[] }>(`/api/messages/${peerId}`);
          setMessages(res.messages);
        }
      } catch {
        setMessages([]);
      }
    }
    load();
  }, [channelId, peerId, user]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  async function sendMessage() {
    if (!user || !text.trim()) return;
    setErr('');
    try {
      if (channelId && !peerId) {
        await api('/api/messages', {
          method: 'POST',
          json: { channelId, type: 'text', text: text.trim() },
        });
        sendRef.current({ type: 'typing', channelId, toUserId: null });
      } else if (peerId) {
        await api('/api/messages', {
          method: 'POST',
          json: { toUserId: peerId, type: 'text', text: text.trim() },
        });
      }
      setText('');
      void refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Ошибка');
    }
  }

  function onTyping() {
    if (channelId && !peerId) {
      sendRef.current({ type: 'typing', channelId });
    } else if (peerId) {
      sendRef.current({ type: 'typing', toUserId: peerId });
    }
  }

  async function onUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !user) return;
    const fd = new FormData();
    fd.append('file', f);
    const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Загрузка');
      return;
    }
    const isVoice = f.type.startsWith('audio');
    const isVideo = f.type.startsWith('video');
    const type = isVideo ? 'video' : isVoice ? 'voice' : 'file';
    await api('/api/messages', {
      method: 'POST',
      json: {
        channelId: channelId && !peerId ? channelId : undefined,
        toUserId: peerId || undefined,
        type,
        text: f.name,
        attachmentUrl: data.url,
        attachmentMime: data.mime,
      },
    });
    e.target.value = '';
  }

  async function toggleRecord() {
    if (recRef.current) {
      recRef.current.stop();
      recRef.current = null;
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(stream);
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (ev) => chunks.push(ev.data);
    rec.onstop = async () => {
      const blob = new Blob(chunks, { type: 'audio/webm' });
      const fd = new FormData();
      fd.append('file', blob, 'voice.webm');
      const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'include' });
      const data = await res.json();
      if (res.ok && user) {
        await api('/api/messages', {
          method: 'POST',
          json: {
            channelId: channelId && !peerId ? channelId : undefined,
            toUserId: peerId || undefined,
            type: 'voice',
            text: 'Голосовое',
            attachmentUrl: data.url,
            attachmentMime: data.mime,
          },
        });
      }
      stream.getTracks().forEach((t) => t.stop());
    };
    rec.start();
    recRef.current = rec;
    window.setTimeout(() => {
      if (recRef.current === rec) {
        rec.stop();
        recRef.current = null;
      }
    }, 120000);
  }

  async function onSubAccept() {
    await api('/api/auth/me', {
      method: 'PATCH',
      json: {
        subscriptionOfferSeen: true,
        subscriptionDeclined: false,
      },
    });
    setSubOpen(false);
    await refresh();
  }

  async function onSubDecline() {
    await api('/api/auth/me', {
      method: 'PATCH',
      json: { subscriptionOfferSeen: true, subscriptionDeclined: true },
    });
    setSubOpen(false);
    await refresh();
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
    nav('/welcome');
  }

  const title = useMemo(() => {
    if (peerId) {
      const u = users.find((x) => x.id === peerId);
      return u ? `${u.emoji} ${displayUsername(u.username)}` : 'Личный чат';
    }
    const ch = channels.find((c) => c.id === channelId);
    return ch?.name || 'Wintozo';
  }, [channelId, peerId, channels, users]);

  if (!user) return null;

  return (
    <div className="chat-root">
      <div
        className={`chat-backdrop ${sideOpen ? 'show' : ''}`}
        onClick={() => setSideOpen(false)}
        aria-hidden
      />
      <aside className={`chat-side ${sideOpen ? 'open' : ''}`}>
        <div className="chat-brand">
          <BrandLogo size="sm" className="chat-logo-img" />
          <div>
            <div className="chat-brand-name">Wintozo</div>
            <div className="chat-brand-sub">
              {user.emoji} {displayUsername(user.username)}
              {user.subscription?.active ? ' · Pro' : ''}
            </div>
          </div>
        </div>
        <div className="chat-tabs">
          <button type="button" className={tab === 'channels' ? 'on' : ''} onClick={() => setTab('channels')}>
            Каналы
          </button>
          <button type="button" className={tab === 'people' ? 'on' : ''} onClick={() => setTab('people')}>
            Люди
          </button>
        </div>
        {tab === 'channels' ? (
          <div className="chat-list">
            {channels.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.id === channelId && !peerId ? 'chat-item active' : 'chat-item'}
                onClick={() => {
                  setChannelId(c.id);
                  setPeerId(null);
                  setSideOpen(false);
                }}
              >
                <span>{c.emoji}</span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="chat-list">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                className={u.id === peerId ? 'chat-item active' : 'chat-item'}
                onClick={() => {
                  setPeerId(u.id);
                  setChannelId(null);
                  setSideOpen(false);
                }}
              >
                <span>{u.emoji}</span>
                <span>
                  {displayUsername(u.username)}
                  {onlineIds.includes(u.id) ? ' · онлайн' : ''}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="chat-battle">
          <div className="chat-battle-title">🔥 Битва смайликов</div>
          <div className="chat-battle-row">
            <span>Очки недели</span>
            <strong>{user.emojiBattle?.points ?? 0}</strong>
          </div>
          <div className="chat-battle-row">
            <span>Серия (7 дней → Pro)</span>
            <strong>
              {user.activityStreak ?? 0} / 7
            </strong>
          </div>
          {user.emojiBattle?.badges?.includes('battle_champion') ? (
            <div className="chat-battle-badge">🏆 Чемпион недели</div>
          ) : null}
          <div className="chat-battle-hint">+1 текст · +2 голос · +3 видео · +5 звонок</div>
        </div>
        <button type="button" className="chat-logout" onClick={logout}>
          Выйти
        </button>
      </aside>

      <main className="chat-main">
        <header className="chat-header">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className="wz-btn wz-btn-ghost chat-burger"
              style={{ minHeight: 44, padding: '0 0.75rem' }}
              onClick={() => setSideOpen(true)}
            >
              ☰
            </button>
            <div>
            <div className="chat-header-title">{title}</div>
            <div className="chat-header-sub">{typing ? `${typing} печатает…` : ' '}</div>
            </div>
          </div>
          {peerId ? (
            <button type="button" className="wz-btn" style={{ minHeight: 44 }} onClick={startCall}>
              📞 Звонок
            </button>
          ) : null}
        </header>

        <div className="chat-messages" ref={listRef}>
          {messages.map((m) => (
            <div
              key={m.id}
              className={`chat-bubble ${m.fromUserId === user.id ? 'me' : ''}`}
              style={{ animation: 'wzSlide 0.35s ease' }}
            >
              <div className="chat-meta">
                {m.from?.emoji} {m.from ? displayUsername(m.from.username) : '…'}
              </div>
              {m.text ? <ChatMessageBody text={m.text} /> : null}
              {m.attachmentUrl ? (
                m.type === 'voice' ? (
                  <audio controls src={m.attachmentUrl} style={{ width: '100%', marginTop: 8 }} />
                ) : m.type === 'video' ? (
                  <video controls src={m.attachmentUrl} style={{ width: '100%', borderRadius: 12, marginTop: 8 }} />
                ) : (
                  <a href={m.attachmentUrl} target="_blank" rel="noreferrer">
                    Файл
                  </a>
                )
              ) : null}
            </div>
          ))}
        </div>

        {err ? <div className="wz-error" style={{ padding: '0 1rem' }}>{err}</div> : null}

        <footer className="chat-inputbar">
          <input ref={fileRef} type="file" hidden onChange={onUploadFile} />
          <button type="button" className="wz-btn wz-btn-ghost" onClick={() => fileRef.current?.click()}>
            Файл
          </button>
          <button type="button" className="wz-btn wz-btn-ghost" onClick={toggleRecord}>
            🎤
          </button>
          <input
            className="wz-input"
            style={{ flex: 1 }}
            placeholder="Сообщение"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendMessage();
            }}
          />
          <button type="button" className="wz-btn" onClick={sendMessage}>
            Отправить
          </button>
        </footer>
      </main>

      {subOpen ? (
        <div className="chat-modal-backdrop">
          <div className="chat-modal wz-card">
            <div className="wz-brand-row">
              <BrandLogo size="md" />
            </div>
            <h2 className="wz-title">Wintozo Pro</h2>
            <p className="wz-sub">7 дней активности подряд — 14 дней Pro. Подключить бонусные функции?</p>
            <div className="wz-row">
              <button type="button" className="wz-btn wz-btn-ghost" onClick={onSubDecline}>
                Позже
              </button>
              <button type="button" className="wz-btn" style={{ flex: 1 }} onClick={onSubAccept}>
                Узнать подробнее
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {callState !== 'idle' ? (
        <div className="chat-call">
          <div className="chat-call-inner">
            <div>{callState === 'incoming' ? 'Входящий звонок' : 'Звонок'}</div>
            <video ref={remoteVideoRef} autoPlay playsInline className="chat-video" />
            <div className="wz-row">
              {callState === 'incoming' ? (
                <button
                  type="button"
                  className="wz-btn"
                  onClick={async () => {
                    if (callRemote) {
                      await ensurePc(callRemote);
                      setCallState('in');
                    }
                  }}
                >
                  Принять
                </button>
              ) : null}
              <button type="button" className="wz-btn wz-btn-ghost" onClick={endCall}>
                Завершить
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
