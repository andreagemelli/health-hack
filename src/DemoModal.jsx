import { useState } from 'react';
import { createHero, computeBaseline, pickQuestDifficulty, applyDay } from '../server/hero.js';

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

export function DemoModal() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('justright');
  const [sleepMin, setSleepMin] = useState(460);
  const [restingHr, setRestingHr] = useState(60);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          position: 'fixed',
          top: 96,
          right: 16,
          background: 'var(--paper)',
          color: 'var(--ink)',
          boxShadow: '0 4px 14px rgba(35, 50, 74, 0.14)',
        }}
      >
        📊 Fair Play &amp; Just-Right
      </button>
    );
  }

  const baseline = computeBaseline(Array.from({ length: 14 }, () => ({ steps: 6000, sleepMin: 450, restingHr: 60 })));
  const difficulty = pickQuestDifficulty({ sleepMin, restingHr }, baseline);
  const info = QUEST_COPY[difficulty];
  const sim = runFairPlaySim();
  const bySteps = [...sim].sort((a, b) => b.todaySteps - a.todaySteps);
  const byFairPlay = [...sim].sort((a, b) => b.xp - a.xp);

  return (
    <div className="panel" style={{ top: '50%', transform: 'translate(-50%, -50%)', width: 'min(480px, calc(100vw - 24px))', zIndex: 20 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Health-Prevention Engine</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ flex: 'none', padding: '6px 12px' }}>Close</button>
      </div>
      <div className="row">
        <button type="button" onClick={() => setTab('justright')} style={{ opacity: tab === 'justright' ? 1 : 0.6 }}>Just-Right Challenge</button>
        <button type="button" onClick={() => setTab('fairplay')} style={{ opacity: tab === 'fairplay' ? 1 : 0.6 }}>Fair Play Ranking</button>
      </div>

      {tab === 'justright' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>
            14-day baseline: <b>7h 30m</b> sleep · <b>60 bpm</b> resting HR
          </div>
          <label style={{ fontSize: '0.9rem' }}>
            Last night&apos;s sleep: <b>{Math.floor(sleepMin / 60)}h {sleepMin % 60}m</b>
            <input type="range" min={210} max={540} step={15} value={sleepMin} onChange={(e) => setSleepMin(Number(e.target.value))} style={{ width: '100%' }} />
          </label>
          <label style={{ fontSize: '0.9rem' }}>
            Morning resting HR: <b>{restingHr} bpm</b>
            <input type="range" min={52} max={74} step={1} value={restingHr} onChange={(e) => setRestingHr(Number(e.target.value))} style={{ width: '100%' }} />
          </label>
          <div style={{ background: 'var(--soft)', borderLeft: `5px solid ${info.color}`, borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 700, fontSize: '1rem' }}>Today&apos;s Quest: {difficulty} — {info.title}</div>
            <p style={{ margin: '4px 0 0', fontSize: '0.88rem' }}>{info.desc}</p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.88rem' }}>
          <div style={{ opacity: 0.8 }}>Same 3 players over 7 days — raw step volume vs. beating your own 14-day baseline:</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ background: 'var(--soft)', borderRadius: 12, padding: 10 }}>
              <strong>Raw Steps Ranking</strong>
              {bySteps.map((p, i) => (
                <div key={p.name} style={{ marginTop: 6 }}>
                  {i + 1}. {p.name.split(' ')[0]} — <b>{p.todaySteps.toLocaleString()}</b>
                </div>
              ))}
            </div>
            <div style={{ background: '#ecfdf5', borderRadius: 12, padding: 10 }}>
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
  );
}
