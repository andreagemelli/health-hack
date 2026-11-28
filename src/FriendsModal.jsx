import { useCallback, useEffect, useState } from 'react';
import { Check, HandHeart, PaperPlaneTilt, Sword, Trash, UserPlus, UsersThree, X } from '@phosphor-icons/react';
import { BIOME_THEMES } from './DungeonArena.jsx';

const PARTY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 5 }, () => PARTY_CHARS[Math.floor(Math.random() * PARTY_CHARS.length)]).join('');

function authHeaders() {
  const token = localStorage.getItem('health_hack_token') || '';
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export function FriendsModal({ open, onClose, myName, heroes = {}, onJoinDungeon, onFlash }) {
  const [tab, setTab] = useState('friends'); // friends | requests | add
  const [data, setData] = useState({ friends: [], incoming: [], outgoing: [] });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/friends', { headers: authHeaders() });
      if (r.ok) setData(await r.json());
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, [open, load]);

  if (!open) return null;

  const myKey = String(myName || '').trim().toLowerCase();
  const friendKeys = new Set(data.friends.map((f) => f.username.toLowerCase()));
  const pendingKeys = new Set([
    ...data.incoming.map((f) => f.username.toLowerCase()),
    ...data.outgoing.map((f) => f.username.toLowerCase()),
  ]);

  const nearbyPlayers = Object.values(heroes).filter((h) => {
    if (!h?.name || h.synthetic) return false;
    const k = h.name.toLowerCase();
    return k !== myKey && !friendKeys.has(k);
  });

  const post = async (path, body, okMsg) => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const r = await fetch(path, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(res.error || 'Could not complete action.');
        return null;
      }
      if (okMsg) setStatus(typeof okMsg === 'function' ? okMsg(res) : okMsg);
      await load();
      return res;
    } catch {
      setError('Could not reach the server.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sendReq = async (username) => {
    const u = String(username || '').trim();
    if (!u) return;
    const res = await post('/api/friends/request', { username: u }, (r) =>
      r.status === 'accepted' ? `You and ${r.username} are now friends!` : `Friend request sent to ${r.username}.`,
    );
    if (res) setQuery('');
  };

  const cheer = async (username) => {
    const res = await post('/api/friends/cheer', { username }, () => `Sent a cheer to ${username}! (+CHA)`);
    if (res && onFlash) onFlash(`Cheered ${username} on!`);
  };

  const inviteToDungeon = async (username, biome = 'meadow') => {
    const partyCode = makeCode();
    const res = await post('/api/friends/invite', { username, biome, partyCode });
    if (res) {
      onClose();
      onJoinDungeon(biome, partyCode);
      onFlash?.(`Invited ${username} to ${BIOME_THEMES[biome]?.name || biome} (Code ${partyCode})`);
    }
  };

  const incomingCount = data.incoming.length;

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal friends-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close friends">×</button>
        <div className="rpg-modal-head">
          <strong><UsersThree size={20} weight="fill" /> Friends &amp; Party</strong>
          <small>Cheer each other on for Charisma (+CHA) and raid dungeons together (+15% ATK).</small>
        </div>

        <div className="friends-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'friends'} className={tab === 'friends' ? 'on' : ''} onClick={() => setTab('friends')}>
            Friends ({data.friends.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>
            Requests {incomingCount > 0 && <span className="req-badge">{incomingCount}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'add'} className={tab === 'add' ? 'on' : ''} onClick={() => setTab('add')}>
            <UserPlus size={14} weight="bold" /> Add
          </button>
        </div>

        {tab === 'friends' && (
          <div className="friends-list">
            {data.friends.length === 0 ? (
              <div className="friends-empty">
                <p>No friends added yet.</p>
                <button type="button" className="coop-btn accent" onClick={() => setTab('add')}>
                  <UserPlus size={15} weight="bold" /> Find or Add a Friend
                </button>
              </div>
            ) : data.friends.map((f) => (
              <div key={f.username} className="friend-row">
                <span className="friend-avatar" style={{ background: f.color }}>
                  <i className={`presence-dot${f.dungeon ? ' raid' : f.online ? ' on' : ''}`} />
                </span>
                <div className="friend-meta">
                  <strong>{f.username}</strong>
                  <small>
                    {f.dungeon
                      ? `Raiding ${BIOME_THEMES[f.dungeon.biome]?.name || f.dungeon.biome} · Wave ${f.dungeon.wave}`
                      : f.online ? `In town · Lv ${f.level} ${f.heroClass}` : 'Offline'}
                  </small>
                </div>
                <div className="friend-actions">
                  {f.dungeon ? (
                    <button
                      type="button"
                      className="friend-act accent"
                      onClick={() => { onClose(); onJoinDungeon(f.dungeon.biome, f.dungeon.partyCode); }}
                      title="Join their active dungeon run"
                    >
                      <Sword size={14} weight="fill" /> Join
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="friend-act"
                        disabled={busy}
                        onClick={() => cheer(f.username)}
                        title="Send a warm cheer (+CHA)"
                      >
                        <HandHeart size={14} weight="fill" /> Cheer
                      </button>
                      {f.online && (
                        <button
                          type="button"
                          className="friend-act accent"
                          disabled={busy}
                          onClick={() => inviteToDungeon(f.username, 'meadow')}
                          title="Invite to a co-op dungeon run"
                        >
                          <Sword size={14} weight="fill" /> Raid
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="friend-act icon"
                    disabled={busy}
                    onClick={() => post('/api/friends/remove', { username: f.username }, `Removed ${f.username}.`)}
                    aria-label={`Remove ${f.username}`}
                    title="Remove friend"
                  >
                    <Trash size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'requests' && (
          <div className="friends-list">
            {data.incoming.length === 0 && data.outgoing.length === 0 && (
              <div className="friends-empty">
                <p>No pending friend requests right now.</p>
              </div>
            )}
            {data.incoming.length > 0 && (
              <>
                <h4 className="friends-subhead">Incoming Requests</h4>
                {data.incoming.map((f) => (
                  <div key={f.username} className="friend-row">
                    <span className="friend-avatar" style={{ background: f.color }} />
                    <div className="friend-meta">
                      <strong>{f.username}</strong>
                      <small>Wants to be friends</small>
                    </div>
                    <div className="friend-actions">
                      <button
                        type="button"
                        className="friend-act accent"
                        disabled={busy}
                        onClick={() => post('/api/friends/accept', { username: f.username }, `You and ${f.username} are now friends!`)}
                      >
                        <Check size={14} weight="bold" /> Accept
                      </button>
                      <button
                        type="button"
                        className="friend-act icon"
                        disabled={busy}
                        onClick={() => post('/api/friends/decline', { username: f.username }, `Declined request from ${f.username}.`)}
                        aria-label={`Decline ${f.username}`}
                      >
                        <X size={14} weight="bold" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
            {data.outgoing.length > 0 && (
              <>
                <h4 className="friends-subhead">Sent Requests</h4>
                {data.outgoing.map((f) => (
                  <div key={f.username} className="friend-row">
                    <span className="friend-avatar" style={{ background: f.color }} />
                    <div className="friend-meta">
                      <strong>{f.username}</strong>
                      <small>Pending approval</small>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {tab === 'add' && (
          <div className="friends-list">
            <form
              className="row"
              onSubmit={(e) => { e.preventDefault(); sendReq(query); }}
            >
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Hero username…"
                maxLength={20}
                autoFocus
              />
              <button type="submit" disabled={busy || query.trim().length < 2} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <PaperPlaneTilt size={15} weight="fill" /> Send
              </button>
            </form>

            <h4 className="friends-subhead">Heroes Online in Town ({nearbyPlayers.length})</h4>
            {nearbyPlayers.length === 0 ? (
              <p className="rpg-note" style={{ fontSize: '0.82rem' }}>No other real players nearby yet — search by username above!</p>
            ) : nearbyPlayers.map((h) => {
              const isPending = pendingKeys.has(h.name.toLowerCase());
              return (
                <div key={h.name} className="friend-row">
                  <span className="friend-avatar" style={{ background: h.color || '#6fa8dc' }}>
                    <i className="presence-dot on" />
                  </span>
                  <div className="friend-meta">
                    <strong>{h.name}</strong>
                    <small>Lv {h.level ?? 1} · {h.heroClass || 'Adventurer'}</small>
                  </div>
                  <button
                    type="button"
                    className={`friend-act${isPending ? '' : ' accent'}`}
                    disabled={busy || isPending}
                    onClick={() => sendReq(h.name)}
                  >
                    {isPending ? 'Pending' : <><UserPlus size={14} weight="bold" /> Add</>}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {status && <p className="rpg-status">{status}</p>}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
