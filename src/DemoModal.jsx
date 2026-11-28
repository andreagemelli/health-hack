import { useState } from 'react';
import { createHero, computeBaseline, pickQuestDifficulty, applyDay } from '../server/hero.js';
import { ChartBar } from '@phosphor-icons/react';

const QUEST_COPY = {
  Rest: { title: 'Long Rest & Gentle Stretch', desc: 'Your body asked for recovery today. Rest days keep your streak and grow Wisdom.', color: '#60a5fa' },
  Light: { title: '10-Minute Easy Stroll', desc: 'A lighter day matched to your baseline — steady progress without pushing.', color: '#34d399' },
  Normal: { title: '25-Minute Brisk Walk or Session', desc: 'Balanced challenge right in your sweet spot.', color: '#fbbf24' },
  Bold: { title: 'Adventure Push (New Personal Best)', desc: 'Well rested and calm resting HR — a great day for a bigger challenge!', color: '#f97316' },
};

function runFairPlaySim() {
  const players = [
    { name: 'Camille (Improver)', baseSteps: 2500, todaySteps: 3500, sleepMin: 450, restingHr: 62 },
    { name: 'Nico (Steady)', baseSteps: 6500, todaySteps: 7100, sleepMin: 440, restingHr: 60 },
    { name: 'Gus (High Volume, Flat)', baseSteps: 12000, todaySteps: 12000, sleepMin: 450, restingHr: 58 },
  ];
  return players.map((p) => {
    const history = Array.from({ length: 14 }, (_, i) => ({
      dayIndex: i + 1,
      steps: p.baseSteps,
      sleepMin: p.sleepMin,
      restingHr: p.restingHr,
      workouts: [],
      checkins: {},
    }));
    let hero = createHero();
    let totalXp = 0;
    for (let d = 15; d <= 21; d++) {
      const res = applyDay(hero, { dayIndex: d, steps: p.todaySteps, sleepMin: p.sleepMin, restingHr: p.restingHr }, history);
      hero = res.hero;
      totalXp += res.xpEarned;
    }
    const pctChange = Math.round(((p.todaySteps - p.baseSteps) / p.baseSteps) * 100);
    return { ...p, level: hero.level, xp: totalXp, pctChange };
  });
}

export function DemoModal({ open, onClose }) {
  const [tab, setTab] = useState('justright');
  const [sleepMin, setSleepMin] = useState(460);
  const [restingHr, setRestingHr] = useState(60);

  if (!open) return null;

  const baseline = computeBaseline(Array.from({ length: 14 }, () => ({ steps: 6000, sleepMin: 450, restingHr: 60 })));
  const difficulty = pickQuestDifficulty({ sleepMin, restingHr }, baseline);
  const info = QUEST_COPY[difficulty];
  const sim = runFairPlaySim();
  const bySteps = [...sim].sort((a, b) => b.todaySteps - a.todaySteps);
  const byFairPlay = [...sim].sort((a, b) => b.xp - a.xp);

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong><ChartBar size={20} weight="fill" /> Health-Prevention Engine</strong>
          <small>Read-only interactive simulator · real Hero stats only come from your Companion app</small>
        </div>
        <div className="seg dark">
          <button type="button" className={tab === 'justright' ? 'on' : ''} onClick={() => setTab('justright')}>Just-Right Challenge</button>
          <button type="button" className={tab === 'fairplay' ? 'on' : ''} onClick={() => setTab('fairplay')}>Fair Play Ranking</button>
        </div>

        {tab === 'justright' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--ink-dim)' }}>
              14-day baseline: <b style={{ color: 'var(--ink)' }}>7h 30m</b> sleep · <b style={{ color: 'var(--ink)' }}>60 bpm</b> resting HR
            </div>
            <label style={{ fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Last night&apos;s sleep: <b>{Math.floor(sleepMin / 60)}h {sleepMin % 60}m</b></span>
              <input type="range" className="demo-range" min={210} max={540} step={15} value={sleepMin} onChange={(e) => setSleepMin(Number(e.target.value))} style={{ width: '100%', padding: 0, boxSizing: 'border-box' }} />
            </label>
            <label style={{ fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Morning resting HR: <b>{restingHr} bpm</b></span>
              <input type="range" className="demo-range" min={52} max={74} step={1} value={restingHr} onChange={(e) => setRestingHr(Number(e.target.value))} style={{ width: '100%', padding: 0, boxSizing: 'border-box' }} />
            </label>
            <div className="rpg-callout" style={{ borderLeftColor: info.color }}>
              <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--ink)' }}>Today&apos;s Quest: {difficulty} — {info.title}</div>
              <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--ink-dim)' }}>{info.desc}</p>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem' }}>
            <div style={{ color: 'var(--ink-dim)' }}>Same 3 players over 7 days — raw step volume vs. beating your own 14-day baseline:</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="rpg-stat-card">
                <strong>Raw Steps Ranking</strong>
                {bySteps.map((p, i) => (
                  <div key={p.name} style={{ marginTop: 6 }}>
                    {i + 1}. {p.name.split(' ')[0]} — <b>{p.todaySteps.toLocaleString()}</b>
                  </div>
                ))}
              </div>
              <div className="rpg-stat-card highlight">
                <strong>Our Fair Play XP</strong>
                {byFairPlay.map((p, i) => (
                  <div key={p.name} style={{ marginTop: 6 }}>
                    {i + 1}. {p.name.split(' ')[0]} — <b>{p.xp} XP</b> ({p.pctChange >= 0 ? `+${p.pctChange}%` : `${p.pctChange}%`})
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
