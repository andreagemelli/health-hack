import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { TUNICS } from '../server/gear.js';
import { MODELS } from './KayKitBody.jsx';
import { KayKitBody } from './KayKitBody.jsx';

const MODEL_META = {
  knight: { label: 'Knight', desc: 'Stalwart plate & shield' },
  barbarian: { label: 'Barbarian', desc: 'Bold northern brawler' },
  mage: { label: 'Mage', desc: 'Arcane robes & spire' },
  rogue: { label: 'Rogue', desc: 'Nimble leather scout' },
  rogue_hooded: { label: 'Hooded', desc: 'Cloaked trailfinder' },
};

const COLOR_NAMES = {
  '#6fa8dc': 'Sky Blue',
  '#e06666': 'Crimson',
  '#93c47d': 'Meadow Green',
  '#f6b26b': 'Amber',
  '#8e7cc3': 'Royal Violet',
  '#ffd966': 'Sun Gold',
};

const FOCUS_OPTIONS = [
  { id: 'cardio', heroClass: 'Ranger', tag: 'Cardio & steps', bonus: '+1 DEX', ability: 'Swift Volley' },
  { id: 'strength', heroClass: 'Guardian', tag: 'Gym & strength', bonus: '+1 STR', ability: 'Shield Wall' },
  { id: 'mind', heroClass: 'Sage', tag: 'Mind & calm', bonus: '+1 INT', ability: 'Calm Aura' },
  { id: 'social', heroClass: 'Bard', tag: 'Moving together', bonus: '+1 CHA', ability: 'Rally Song' },
];

const SLEEP_OPTIONS = [
  { id: 'steady', label: 'Steady nights', note: 'Balanced daily quests · +1 WIS' },
  { id: 'short', label: 'Short or uneven', note: 'Rest-first quests · rest counts too' },
];

const PACE_OPTIONS = [
  { id: 'light', label: 'Light', note: 'Easy & steady' },
  { id: 'moderate', label: 'Moderate', note: '+1 CON' },
  { id: 'high', label: 'Active', note: '+1 CON' },
];

const STEPS = [
  { id: 0, label: 'Appearance' },
  { id: 1, label: 'Playstyle' },
  { id: 2, label: 'Account' },
];

function Icon({ name, size = 18 }) {
  const p = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'crest':
      return (
        <svg {...p}>
          <path d="M12 2.5L4.5 5.8v5.8c0 4.9 3.2 9.1 7.5 10.4 4.3-1.3 7.5-5.5 7.5-10.4V5.8L12 2.5z" />
          <path d="M12 7.5v8M8.5 11.5h7" />
        </svg>
      );
    case 'knight':
      return (
        <svg {...p}>
          <path d="M12 3L5 6v5.5c0 4.5 3 8.2 7 9.5 4-1.3 7-5 7-9.5V6l-7-3z" />
          <path d="M9 11h6" />
        </svg>
      );
    case 'barbarian':
      return (
        <svg {...p}>
          <path d="M14.5 4.5l5 5-9.5 9.5-5-5 9.5-9.5z" />
          <path d="M5 19l3-3M16 3l5 5" />
        </svg>
      );
    case 'mage':
      return (
        <svg {...p}>
          <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" />
          <path d="M5 20l5-5" />
        </svg>
      );
    case 'rogue':
      return (
        <svg {...p}>
          <path d="M19 5L9 15" />
          <path d="M14 5h5v5" />
          <path d="M6 12l6 6M5 19l3-3" />
        </svg>
      );
    case 'rogue_hooded':
      return (
        <svg {...p}>
          <path d="M12 3c-4.5 2-7 6-7 11.5V19h14v-4.5C19 9 16.5 5 12 3z" />
          <path d="M9 12.5c1.2-.8 4.8-.8 6 0" />
        </svg>
      );
    case 'cardio':
      return (
        <svg {...p}>
          <path d="M13 4a2 2 0 100 4 2 2 0 000-4z" />
          <path d="M6 19l3.5-5 3 2 2.5-5 3 1.5" />
          <path d="M7 12l2.5-2.5L13 11" />
        </svg>
      );
    case 'strength':
      return (
        <svg {...p}>
          <path d="M6 8v8M18 8v8M3.5 10v4M20.5 10v4M6 12h12" />
        </svg>
      );
    case 'mind':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l2.5 2.5" />
        </svg>
      );
    case 'social':
      return (
        <svg {...p}>
          <circle cx="9" cy="8.5" r="3" />
          <circle cx="16.5" cy="9.5" r="2.5" />
          <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
          <path d="M15 14.5c2 .2 3.8 1.5 4.5 4.5" />
        </svg>
      );
    case 'moon':
      return <svg {...p}><path d="M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z" /></svg>;
    case 'sun':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      );
    case 'shuffle':
      return (
        <svg {...p}>
          <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...p}>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="2.8" />
        </svg>
      );
    case 'eyeOff':
      return (
        <svg {...p}>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2.8 2.8 0 003.8 3.8" />
          <path d="M9.4 5.3A10.7 10.7 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4.1M6.3 6.3A17.6 17.6 0 002 12s3.5 7 10 7a10.4 10.4 0 004.5-1" />
        </svg>
      );
    case 'arrowRight':
      return <svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
    case 'arrowLeft':
      return <svg {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>;
    case 'check':
      return <svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
    default:
      return null;
  }
}

function HeroPreviewStage({ hero, onRandomize, showRandomize }) {
  const motion = useRef({ speed: 0, air: false, hitT: 0, down: false });
  const accent = hero.color || TUNICS[0];

  return (
    <div className="forge-stage">
      <div className="forge-stage-top">
        <span className="forge-badge">
          <i className="forge-badge-dot" style={{ background: accent }} />
          Lv 1 · {hero.heroClass}
        </span>
        {showRandomize && (
          <button
            type="button"
            className="forge-icon-btn"
            onClick={onRandomize}
            title="Randomize look"
            aria-label="Randomize look"
          >
            <Icon name="shuffle" size={16} />
          </button>
        )}
      </div>

      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.9, 6.3], fov: 31 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
      >
        <hemisphereLight args={['#ffffff', '#f6dfcd', 1.25]} />
        <directionalLight position={[3.5, 5.5, 4.5]} intensity={1.9} color="#fff7e6" castShadow shadow-mapSize={[512, 512]} />
        <directionalLight position={[-4, 2.5, -3]} intensity={0.9} color="#93c5fd" />
        <directionalLight position={[0, 2.5, -5]} intensity={0.75} color={accent} />

        <group position={[0, -0.68, 0]}>
          {/* Carved stone & brass pedestal */}
          <mesh position={[0, -0.1, 0]} receiveShadow>
            <cylinderGeometry args={[0.88, 0.98, 0.18, 40]} />
            <meshStandardMaterial color="#ebe6f5" metalness={0.1} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.005, 0]} receiveShadow>
            <cylinderGeometry args={[0.8, 0.84, 0.03, 40]} />
            <meshStandardMaterial color="#ffffff" metalness={0.05} roughness={0.7} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
            <ringGeometry args={[0.7, 0.78, 48]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
            <circleGeometry args={[0.5, 32]} />
            <meshBasicMaterial color="#1d1b3a" transparent opacity={0.12} />
          </mesh>

          <Suspense fallback={null}>
            <group key={hero.model}>
              <KayKitBody hero={hero} motion={motion} />
            </group>
          </Suspense>
        </group>

        <OrbitControls
          target={[0, 0.15, 0]}
          enablePan={false}
          enableZoom={false}
          autoRotate
          autoRotateSpeed={1.15}
          minPolarAngle={Math.PI / 2.6}
          maxPolarAngle={Math.PI / 1.92}
        />
      </Canvas>

      <div className="forge-stage-foot">
        <strong className="forge-hero-name">{hero.name?.trim() || 'Unnamed Hero'}</strong>
        <span className="forge-hero-sub">
          {MODEL_META[hero.model]?.label || 'Knight'} · Drag to rotate
        </span>
      </div>
    </div>
  );
}

export function RegistrationFlow({
  authMode,
  setAuthMode,
  name,
  setName,
  password,
  setPassword,
  color,
  setColor,
  model,
  setModel,
  head,
  setHead,
  cape,
  setCape,
  focus,
  setFocus,
  sleep,
  setSleep,
  activity,
  setActivity,
  error,
  setError,
  submitting = false,
  onSubmit,
}) {
  const [step, setStep] = useState(0);
  const [showPass, setShowPass] = useState(false);
  const nameInputRef = useRef(null);
  const isNameTaken = authMode === 'register' && /already taken/i.test(error || '');

  useEffect(() => {
    if (isNameTaken && step === 2) {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }
  }, [isNameTaken, step]);

  const selectedFocus = FOCUS_OPTIONS.find((f) => f.id === focus) || FOCUS_OPTIONS[0];

  const starterStats = useMemo(() => {
    const s = { STR: 0, DEX: 0, CON: 0, WIS: 0, INT: 0, CHA: 0 };
    if (focus === 'strength') s.STR += 1;
    else if (focus === 'cardio') s.DEX += 1;
    else if (focus === 'mind') s.INT += 1;
    else if (focus === 'social') s.CHA += 1;
    if (sleep === 'steady') s.WIS += 1;
    if (activity === 'moderate' || activity === 'high') s.CON += 1;
    return s;
  }, [focus, sleep, activity]);

  const previewHero = useMemo(() => ({
    name,
    color,
    model,
    head,
    cape,
    weapon: 'wood_sword',
    shield: 'plank_shield',
    heroClass: selectedFocus.heroClass,
    meditating: false,
  }), [name, color, model, head, cape, selectedFocus.heroClass]);

  const randomizeLook = () => {
    setModel(MODELS[Math.floor(Math.random() * MODELS.length)]);
    setColor(TUNICS[Math.floor(Math.random() * TUNICS.length)]);
    setHead(Math.random() < 0.45 ? 'leather_cap' : '');
    setCape(Math.random() < 0.75 ? 'traveler' : '');
  };

  const switchMode = (next) => {
    setAuthMode(next);
    setError('');
  };

  const trimmedName = name.trim();
  const canSubmitRegister = trimmedName.length >= 2 && trimmedName.length <= 20 && password.length >= 4;
  const canSubmitLogin = trimmedName.length >= 2 && password.length >= 4;

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (authMode === 'register' && step < 2) {
      setStep((s) => Math.min(2, s + 1));
      return;
    }
    onSubmit(e);
  };

  return (
    <div className="login-overlay">
      <div className={`forge-shell${authMode === 'login' ? ' is-login' : ''}`}>
        <HeroPreviewStage
          hero={previewHero}
          onRandomize={randomizeLook}
          showRandomize={authMode === 'register'}
        />

        <form className="forge-panel" onSubmit={handleFormSubmit} noValidate>
          <div className="forge-head">
            <div className="forge-brand">
              <span className="forge-mark"><Icon name="crest" size={18} /></span>
              <div>
                <h1>Heroes of Lumière</h1>
                <p>Real-life habits forge your Hero.</p>
              </div>
            </div>
            <div className="forge-mode" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'register'}
                className={authMode === 'register' ? 'on' : ''}
                onClick={() => switchMode('register')}
              >
                New Hero
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                className={authMode === 'login' ? 'on' : ''}
                onClick={() => switchMode('login')}
              >
                Sign in
              </button>
            </div>
          </div>

          {authMode === 'register' ? (
            <>
              <nav className="forge-steps" aria-label="Registration steps">
                {STEPS.map((s) => {
                  const done = step > s.id;
                  const active = step === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`forge-step${active ? ' active' : ''}${done ? ' done' : ''}`}
                      onClick={() => { setError(''); setStep(s.id); }}
                      aria-current={active ? 'step' : undefined}
                    >
                      <span className="forge-step-num">
                        {done ? <Icon name="check" size={12} /> : s.id + 1}
                      </span>
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="forge-body">
                {step === 0 && (
                  <div className="forge-section" key="step-0">
                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label>Hero Archetype</label>
                        <span>{MODEL_META[model]?.desc}</span>
                      </div>
                      <div className="forge-model-grid" role="radiogroup" aria-label="Hero model">
                        {MODELS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={model === m}
                            className={`forge-model-card${model === m ? ' on' : ''}`}
                            onClick={() => setModel(m)}
                          >
                            <span className="forge-model-ico"><Icon name={m} size={18} /></span>
                            <span>{MODEL_META[m].label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label>Banner Colour</label>
                        <span>{COLOR_NAMES[color] || color}</span>
                      </div>
                      <div className="forge-swatches" role="radiogroup" aria-label="Banner colour">
                        {TUNICS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            role="radio"
                            aria-checked={c === color}
                            className={`forge-swatch${c === color ? ' on' : ''}`}
                            style={{ '--sw': c }}
                            onClick={() => setColor(c)}
                            aria-label={COLOR_NAMES[c] || c}
                            title={COLOR_NAMES[c] || c}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="forge-gear-grid">
                      <div className="forge-field">
                        <label>Headgear</label>
                        <div className="forge-pills">
                          <button type="button" className={head === '' ? 'on' : ''} onClick={() => setHead('')}>
                            Default
                          </button>
                          <button type="button" className={head === 'leather_cap' ? 'on' : ''} onClick={() => setHead('leather_cap')}>
                            Bear Hood
                          </button>
                        </div>
                      </div>
                      <div className="forge-field">
                        <label>Cape</label>
                        <div className="forge-pills">
                          <button type="button" className={cape === 'traveler' ? 'on' : ''} onClick={() => setCape('traveler')}>
                            Traveler
                          </button>
                          <button type="button" className={cape === '' ? 'on' : ''} onClick={() => setCape('')}>
                            None
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="forge-hint">
                      Every Hero starts with a Wooden Sword and Plank Shield. Real-life habits unlock rarer gear in town and on the Companion app.
                    </p>
                  </div>
                )}

                {step === 1 && (
                  <div className="forge-section" key="step-1">
                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label>Primary Focus</label>
                        <span>Shapes your starter class &amp; ability</span>
                      </div>
                      <div className="forge-focus-grid" role="radiogroup" aria-label="Primary focus">
                        {FOCUS_OPTIONS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            role="radio"
                            aria-checked={focus === f.id}
                            className={`forge-choice-card${focus === f.id ? ' on' : ''}`}
                            onClick={() => setFocus(f.id)}
                          >
                            <div className="forge-choice-top">
                              <span className="forge-choice-ico"><Icon name={f.id} size={17} /></span>
                              <strong>{f.heroClass}</strong>
                              <em>{f.bonus}</em>
                            </div>
                            <small>{f.tag} · {f.ability}</small>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="forge-field">
                      <label>Typical Sleep</label>
                      <div className="forge-two-col" role="radiogroup" aria-label="Sleep rhythm">
                        {SLEEP_OPTIONS.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            role="radio"
                            aria-checked={sleep === o.id}
                            className={`forge-choice-card compact${sleep === o.id ? ' on' : ''}`}
                            onClick={() => setSleep(o.id)}
                          >
                            <div className="forge-choice-top">
                              <span className="forge-choice-ico">
                                <Icon name={o.id === 'steady' ? 'sun' : 'moon'} size={16} />
                              </span>
                              <strong>{o.label}</strong>
                            </div>
                            <small>{o.note}</small>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label>Current Pace</label>
                        <span>No pressure — consistency beats volume</span>
                      </div>
                      <div className="forge-pills three" role="radiogroup" aria-label="Current activity pace">
                        {PACE_OPTIONS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={activity === p.id}
                            className={activity === p.id ? 'on' : ''}
                            onClick={() => setActivity(p.id)}
                          >
                            <span>{p.label}</span>
                            <small>{p.note}</small>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="forge-stat-strip" aria-label="Starting attributes">
                      {Object.entries(starterStats).map(([k, v]) => (
                        <div key={k} className={`forge-stat-pill${v > 0 ? ' lit' : ''}`}>
                          <span>{k}</span>
                          <b>{v}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="forge-section" key="step-2">
                    <div className="forge-summary">
                      <span className="forge-summary-dot" style={{ background: color }} />
                      <div className="forge-summary-text">
                        <strong>{MODEL_META[model]?.label} · {selectedFocus.heroClass}</strong>
                        <small>{selectedFocus.ability} · {sleep === 'steady' ? 'Steady nights' : 'Rest-first rhythm'}</small>
                      </div>
                      <button type="button" className="forge-edit-link" onClick={() => setStep(0)}>
                        Edit look
                      </button>
                    </div>

                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label htmlFor="forge-name">Hero Name</label>
                        <span className={trimmedName.length > 0 && trimmedName.length < 2 ? 'warn' : ''}>
                          {trimmedName.length}/20
                        </span>
                      </div>
                      <input
                        ref={nameInputRef}
                        id="forge-name"
                        className={isNameTaken ? 'is-error' : ''}
                        aria-invalid={isNameTaken ? 'true' : undefined}
                        value={name}
                        onChange={(e) => { setName(e.target.value); if (error) setError(''); }}
                        placeholder="Choose a name (2–20 chars)"
                        maxLength={20}
                        autoComplete="username"
                        autoFocus
                        required
                      />
                    </div>

                    <div className="forge-field">
                      <div className="forge-label-row">
                        <label htmlFor="forge-pass">Password</label>
                        <span>Also signs you into the Companion app</span>
                      </div>
                      <div className="forge-pass-wrap">
                        <input
                          id="forge-pass"
                          type={showPass ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
                          placeholder="At least 4 characters"
                          minLength={4}
                          autoComplete="new-password"
                          required
                        />
                        <button
                          type="button"
                          className="forge-pass-toggle"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                        >
                          <Icon name={showPass ? 'eyeOff' : 'eye'} size={17} />
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="forge-error" role="alert">
                        <span>{error}</span>
                        {isNameTaken && (
                          <button
                            type="button"
                            className="forge-error-action"
                            onClick={() => switchMode('login')}
                          >
                            Sign in instead
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="forge-foot">
                {step > 0 ? (
                  <button type="button" className="forge-btn-ghost" disabled={submitting} onClick={() => setStep((s) => s - 1)}>
                    <Icon name="arrowLeft" size={16} />
                    <span>Back</span>
                  </button>
                ) : (
                  <span className="forge-foot-note">Step 1 of 3</span>
                )}

                {step < 2 ? (
                  <button type="button" className="forge-btn-primary" onClick={() => setStep((s) => s + 1)}>
                    <span>{step === 0 ? 'Continue to Playstyle' : 'Continue to Account'}</span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                ) : (
                  <button type="submit" className="forge-btn-primary" disabled={!canSubmitRegister || submitting}>
                    <span>{submitting ? 'Creating Hero…' : 'Enter Lumière'}</span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="forge-login-body">
              <div className="forge-login-copy">
                <h2>Welcome back</h2>
                <p>Sign in with your Hero name and password to rejoin town.</p>
              </div>

              <div className="forge-field">
                <label htmlFor="login-name">Hero Name</label>
                <input
                  id="login-name"
                  value={name}
                  onChange={(e) => { setName(e.target.value); if (error) setError(''); }}
                  placeholder="Your Hero name"
                  maxLength={20}
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>

              <div className="forge-field">
                <label htmlFor="login-pass">Password</label>
                <div className="forge-pass-wrap">
                  <input
                    id="login-pass"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
                    placeholder="Your password"
                    minLength={4}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="forge-pass-toggle"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showPass ? 'eyeOff' : 'eye'} size={17} />
                  </button>
                </div>
              </div>

              {error && <p className="forge-error" role="alert">{error}</p>}

              <button type="submit" className="forge-btn-primary full" disabled={!canSubmitLogin || submitting}>
                <span>{submitting ? 'Signing in…' : 'Enter the Realm'}</span>
                <Icon name="arrowRight" size={16} />
              </button>

              <p className="forge-switch-hint">
                First time here?{' '}
                <button type="button" className="forge-inline-link" onClick={() => switchMode('register')}>
                  Create a new Hero
                </button>
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
