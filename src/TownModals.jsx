// Talking to the townsfolk and shopping at the Boutique. Rules and numbers live in server/ (paris.js, shop.js).
import { useEffect, useState } from 'react';
import { NPCS, GATHERINGS } from '../server/paris.js';
import { ATTRIBUTE_INFO } from '../server/hero.js';
import { deriveHeroStats } from '../server/stats.js';
import { Coins, FlowerLotus, Gift, ShieldCheck, Sneaker, Sparkle, Storefront, Sword, Target } from '@phosphor-icons/react';
import { GearIcon } from './icons.jsx';

const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({}))) }));

// "+1 INT · +5 Écus": the same wording as the Companion's gainLabels.
export const gainText = (gains = {}) => Object.entries(gains).map(([k, v]) => {
  if (k === 'xp') return `+${v} XP`;
  if (k === 'ecus') return `+${v} Écus`;
  if (k === 'mana') return `+${v} Mana`;
  if (k === 'cooking') return `+${v} Cooking`;
  return `+${v} ${ATTRIBUTE_INFO[k]?.short ?? k}`;
}).join(' · ');

// A gathering: join, stay for the proof (a calm minute, or real steps from the Companion), finish together.
function Gathering({ id, code, onStatus }) {
  const g = GATHERINGS[id];
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const tick = () => fetch(`/api/gather/${id}/status?code=${encodeURIComponent(code)}`).then((r) => r.json()).then((s) => live && setSt(s)).catch(() => {});
    tick();
    const t = setInterval(tick, 1000);
    return () => { live = false; clearInterval(t); };
  }, [id, code]);

  const act = async (action) => {
    setBusy(true);
    try {
      const d = await post(`/api/gather/${id}/${action}`, { code });
      if (action === 'start') { setSt(d); onStatus(g.minSteps ? 'You joined the club. Walk or jog at your own pace: your Companion counts the steps.' : 'Sit, breathe in for 4 and out for 6. One minute is the whole practice.'); }
      else if (d.counted) onStatus(`Done${d.withOthers ? ', together' : ''}! ${gainText(d.gains)}`);
      else if (d.reason === 'steps') onStatus(`${d.steps} of ${d.minSteps} steps so far. Keep going with the club, or leave: resting is fine too.`);
      else if (d.reason === 'too short') onStatus('Stopped early: nothing lost. Come back any time.');
      else onStatus(d.error || 'See you next time.');
    } catch {
      onStatus('Could not reach the town, try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const inIt = st?.meditating;
  const pct = !inIt ? 0 : g.minSteps ? (st.steps / g.minSteps) * 100 : (st.elapsedMs / g.minMs) * 100;
  const ready = inIt && pct >= 100;
  return (
    <div className="gathering">
      <div className="gathering-head">
        <b>{g.label}</b>
        <small>{st?.others?.length ? `With ${st.others.join(', ')}` : 'Nobody else yet: invite a friend over'}</small>
      </div>
      {inIt && (
        <div className="gauge mana"><i style={{ width: `${Math.min(100, pct)}%` }} />
          <em>{g.minSteps ? `${st.steps} / ${g.minSteps} steps` : `${Math.floor(st.elapsedMs / 1000)}s / ${g.minMs / 1000}s`}</em>
        </div>
      )}
      <div className="row">
        {!inIt && <button type="button" disabled={busy} onClick={() => act('start')}>{g.minSteps ? <><Sneaker size={16} weight="fill" /> Join the run</> : <><FlowerLotus size={16} weight="fill" /> Join the circle</>}</button>}
        {inIt && <button type="button" disabled={busy || !ready} onClick={() => act('finish')}>{ready ? 'Finish' : g.minSteps ? 'Keep moving…' : 'Breathing…'}</button>}
        {inIt && <button type="button" className="ghost" disabled={busy} onClick={() => act('leave')}>Leave</button>}
      </div>
    </div>
  );
}

// Rich, lore-accurate NPC interactions: NO in-game stat farming buttons!
// Real-life workouts, hydration, cooking, and sleep come strictly from the Companion phone / wearable.
export function NpcModal({ id, live, hero, code, isIntro = false, onClose, onOpen, onEmote }) {
  const def = NPCS[id];
  const [history, setHistory] = useState(() => [{ who: 'npc', text: def.lines[0] }]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const derived = deriveHeroStats(hero || {});

  const appraisal = {
    gus: {
      stat: `💧 ${derived.mana} Mana · 🍳 ${derived.cooking} Cooking`,
      power: `+${derived.startShield} Start Shield · +${derived.healOrb} Heal Orbs in Catacombs`,
      tip: 'Log real water & home-cooked meals on your Companion app to charge Mana and Heal Orbs.',
    },
    bastien: {
      stat: `💪 ${derived.str} STR · ❤️ ${derived.con} CON`,
      power: `${derived.damage} Attack · ${derived.maxHp} Max HP · +${derived.jumpBoostPct}% Jump`,
      tip: 'Real-life strength & gym sessions on your Companion app forge STR & CON — test them in the Catacombs!',
    },
    margaux: {
      stat: `🏃 ${derived.dex} DEX · 👣 ${(hero?.steps ?? 0).toLocaleString()} steps`,
      power: `+${derived.speedBoostPct}% Town Speed · ${derived.townDashCd}s Dash CD`,
      tip: 'Join the Seine Run Club below — only real steps streamed from your Companion phone count!',
    },
    anselme: {
      stat: `📖 ${derived.int} INT · 🌙 ${derived.wis} WIS`,
      power: `${Math.round(derived.crit * 100)}% Crit · ${derived.abilityCd}s Nova Cooldown`,
      tip: 'Sit in the live 60-second Breath Circle with friends — a real calm minute sharpens your mind.',
    },
    colette: {
      stat: `🎶 ${derived.cha} CHA · 🪙 ${hero?.ecus ?? 0} Écus`,
      power: `${derived.reviveRate}× Ally Revive · Boutique Charisma Discount`,
      tip: 'Earn Écus in the Catacombs and group gatherings, then spend them on Parisian style.',
    },
    mo: {
      stat: `🌙 ${derived.wis} WIS · Quest: ${hero?.quest || 'Normal'}`,
      power: `+${derived.novaShield} Nova Shield · Adaptive Just-Right Difficulty`,
      tip: 'Your wearable sleep & resting HR set today’s Quest automatically — rest days always count.',
    },
  }[id];

  const ask = async (e) => {
    e.preventDefault();
    const msg = text.trim();
    if (!msg || loading) return;
    document.activeElement?.blur?.();
    setHistory((h) => [...h.slice(-3), { who: 'me', text: msg }]);
    setText('');
    setLoading(true);
    try {
      const d = await post('/api/npc', { npc: id, message: msg });
      const fallback = def.lines[Math.floor(Math.random() * def.lines.length)];
      setHistory((h) => [...h.slice(-4), { who: 'npc', text: d.reply || fallback }]);
    } catch {
      setHistory((h) => [...h.slice(-4), { who: 'npc', text: `${def.name} smiles warmly and waves you over.` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="rpg-modal npc-modal" onSubmit={ask} style={{ '--npc': def.color }}>
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong><GearIcon name={def.icon} size={20} /> {def.name}</strong>
          <small>{def.title}{live?.doing ? ` · ${live.doing}` : ''}</small>
        </div>

        {isIntro && (
          <div className="rpg-callout intro-npc-callout">
            <b>Welcome to Lutèce, Hero!</b> Your stats never come from clicking buttons in town — they grow strictly from your real-life steps, sleep, water, meals &amp; workouts synced from the Companion phone. Bring that power to Les Catacombes!
          </div>
        )}

        {appraisal && (
          <div className="rpg-stat-card" style={{ borderColor: def.color, background: '#fff' }}>
            <div className="rpg-stat-top" style={{ flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span>{appraisal.stat}</span>
              <span className="npc-power-badge">{appraisal.power}</span>
            </div>
            <small>{appraisal.tip}</small>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
          {history.map((m, i) => (
            <p key={i} className="rpg-callout" style={{ borderLeftColor: m.who === 'me' ? '#6366f1' : def.color, background: m.who === 'me' ? 'var(--soft)' : 'var(--tint)', padding: '8px 11px', fontSize: '0.86rem' }}>
              {m.who === 'me' ? <><b>You:</b> {m.text}</> : m.text}
            </p>
          ))}
          {loading && <p className="rpg-callout" style={{ borderLeftColor: def.color, padding: '8px 11px', color: 'var(--ink-dim)' }}>…</p>}
        </div>

        <div className="row">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Chat with ${def.name}…`} maxLength={300} />
          <button type="submit" style={{ flex: 'none', padding: '10px 20px' }} disabled={loading}>Say</button>
        </div>

        <div className="npc-service">
          {def.gathering && <Gathering id={def.gathering} code={code} onStatus={setStatus} />}
          {def.shop && <button type="button" className="npc-primary" onClick={() => onOpen('shop')}><Storefront size={16} weight="fill" /> Open the Boutique</button>}
          {def.quest && <button type="button" className="npc-primary" onClick={() => onOpen('quest')}><Target size={16} weight="fill" /> View Today&apos;s Quest</button>}
          {id === 'bastien' && <button type="button" className="npc-primary" onClick={() => onOpen('dungeon')}><Sword size={16} weight="fill" /> Enter the Catacombs</button>}
          {id === 'gus' && (
            <button type="button" className="npc-primary" onClick={() => { onEmote?.('☕ Santé at Café du Chaudron!'); setStatus('You raised a glass of fresh water with the terrace!'); }}>
              <Sparkle size={16} weight="fill" /> Raise a Toast on the Terrace
            </button>
          )}
          <button type="button" className="ghost" onClick={() => onOpen('companion')}><ShieldCheck size={16} weight="fill" /> Sync Companion Phone</button>
        </div>
        {status && <p className="rpg-status">{status}</p>}
      </form>
    </div>
  );
}

// Madame Colette's Boutique: cosmetic pieces for Écus, and gifts to a Hero standing next to you.
export function ShopModal({ code, heroes, myId, onClose }) {
  const [sheet, setSheet] = useState(null);
  const [status, setStatus] = useState('');
  const [to, setTo] = useState('');
  const [ecus, setEcus] = useState(5);
  const [item, setItem] = useState('');
  const load = () => fetch(`/api/companion/${encodeURIComponent(code)}`).then((r) => (r.ok ? r.json() : null)).then(setSheet).catch(() => {});
  useEffect(() => { load(); }, [code]);

  const me = heroes[myId];
  const nearby = Object.entries(heroes)
    .filter(([id, h]) => id !== myId && !h.synthetic && me && Math.hypot(h.x - me.x, h.z - me.z) < 6)
    .map(([, h]) => h.name);

  const buy = async (id) => {
    const d = await post('/api/shop/buy', { code, id });
    setStatus(d.ok ? `Bought for ${d.cost} Écus. Wear it from here or from your phone.` : d.error);
    load();
  };
  const wear = async (slot, id) => {
    const d = await post(`/api/companion/${encodeURIComponent(code)}/equip`, { slot, id });
    if (d.ok) setSheet(d);
  };
  const gift = async (e) => {
    e.preventDefault();
    const d = await post('/api/gift', { code, to: to || nearby[0], ecus: Number(ecus) || 0, item });
    setStatus(d.ok ? 'Gift given. Merci!' : d.error);
    setItem('');
    load();
  };

  const owned = sheet?.shop?.filter((x) => x.owned) ?? [];
  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal shop-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong><Storefront size={20} weight="fill" /> Louvre Boutique</strong>
          <small>Madame Colette · Écus come from the Catacombs and from doing things together</small>
        </div>
        {!sheet ? <p className="rpg-status">Opening the shop…</p> : (
          <>
            <div className="shop-purse">
              <b><Coins size={18} weight="fill" /> {sheet.ecus} Écus</b>
              {sheet.discount > 0 && <small>Charisma discount: {Math.round(sheet.discount * 100)}%</small>}
            </div>
            <div className="shop-grid">
              {sheet.shop.map((x) => {
                const worn = sheet.loadout[x.slot] === x.id;
                return (
                  <div key={x.id} className={`shop-item ${x.rarity}`}>
                    <span className="slot-icon"><GearIcon name={x.icon} size={24} /></span>
                    <b>{x.name}</b>
                    {x.owned
                      ? <button type="button" className={worn ? 'wearing' : ''} disabled={worn} onClick={() => wear(x.slot, x.id)}>{worn ? '✓ Wearing' : 'Wear'}</button>
                      : <button type="button" disabled={sheet.ecus < x.price} onClick={() => buy(x.id)}><Coins size={14} weight="fill" /> {x.price}</button>}
                  </div>
                );
              })}
            </div>
            <form className="gift" onSubmit={gift}>
              <b><Gift size={16} weight="fill" /> Give a gift, in person</b>
              {nearby.length === 0 ? <small>Walk over to another Hero (a few steps away) to give them Écus or a Boutique piece.</small> : (
                <div className="row">
                  <select value={to || nearby[0]} onChange={(e) => setTo(e.target.value)} aria-label="To">
                    {nearby.map((n) => <option key={n}>{n}</option>)}
                  </select>
                  <input type="number" min={0} max={100} value={ecus} onChange={(e) => setEcus(e.target.value)} aria-label="Écus" style={{ width: 70 }} />
                  <select value={item} onChange={(e) => setItem(e.target.value)} aria-label="Item">
                    <option value="">No item</option>
                    {owned.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <button type="submit">Give</button>
                </div>
              )}
            </form>
          </>
        )}
        {status && <p className="rpg-status">{status}</p>}
      </div>
    </div>
  );
}
