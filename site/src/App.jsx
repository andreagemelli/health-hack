import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, Barbell, BookOpenText, DeviceMobile, Heartbeat, LinkSimple, MoonStars, PersonSimpleRun, QrCode, UsersThree,
} from '@phosphor-icons/react';

// Where the live world and the Companion download live. Set at build time on Qovery (see site/README.md).
const WORLD_URL = import.meta.env.VITE_WORLD_URL || 'https://http-z54c94066-z1d34a311-gtw.z3bfa4a28.rustrocks.me';
const APP_URL = import.meta.env.VITE_COMPANION_URL || '#app';

// Fades a block in once, the first time it scrolls into view. Static under reduced motion (see CSS).
function Reveal({ as: Tag = 'div', className = '', delay = 0, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('in'); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={{ '--d': `${delay}ms` }}>{children}</Tag>;
}

const Cta = ({ href, children, ghost }) => (
  <a className={`btn${ghost ? ' ghost' : ''}`} href={href}>{children}<ArrowRight size={18} weight="bold" aria-hidden /></a>
);

function Nav() {
  return (
    <header className="nav">
      <a className="brand" href="#top">Health Hack Town</a>
      <nav aria-label="Sections">
        <a href="#quest">Daily quest</a>
        <a href="#hero">Your Hero</a>
        <a href="#app">Companion</a>
      </nav>
      <Cta href={WORLD_URL}>Enter the world</Cta>
    </header>
  );
}

function HeroSection() {
  return (
    <section className="hero wrap" id="top">
      <div className="hero-copy">
        <h1>Real life levels up your Hero.</h1>
        <p className="lead">A cosy 3D town where sleep, walks and a glass of water make your character stronger. Rest counts too.</p>
        <div className="actions">
          <Cta href={WORLD_URL}>Enter the world</Cta>
          <Cta href={APP_URL} ghost>Get the app</Cta>
        </div>
      </div>
      <div className="hero-shot">
        <img src="/img/town.jpg" width="1800" height="1125" alt="A knight Hero in the Emerald Vale town square, with the inn, the dungeon gate, a minimap and the action bar." fetchPriority="high" />
      </div>
    </section>
  );
}

const QUESTS = {
  rested: { label: 'Slept well', tier: 'Bold', text: 'Walk 8,000 steps today.', note: 'You woke up ready, so the quest stretches you a little.' },
  okay: { label: 'So-so night', tier: 'Normal', text: 'Twenty minutes of anything that moves you.', note: 'A steady day. Pick whatever you enjoy.' },
  rough: { label: 'Rough night', tier: 'Rest', text: 'A ten-minute stretch. Or nothing at all.', note: 'Same reward, and your streak stays safe.' },
};

function QuestSection() {
  const [key, setKey] = useState('rough');
  const q = QUESTS[key];
  return (
    <section className="band quest" id="quest">
      <div className="wrap quest-grid">
        <Reveal className="quest-copy">
          <h2>Slept badly? Your quest gets smaller.</h2>
          <p>Each quest is sized to your own sleep and resting heart rate, never to anyone else's. Rest keeps your streak.</p>
        </Reveal>
        <Reveal className="quest-card" delay={120}>
          <div className="seg" role="tablist" aria-label="How did you sleep?">
            {Object.entries(QUESTS).map(([k, v]) => (
              <button key={k} type="button" role="tab" aria-selected={k === key} className={k === key ? 'on' : ''} onClick={() => setKey(k)}>{v.label}</button>
            ))}
          </div>
          <div className="quest-out" key={key} aria-live="polite">
            <span className="chip">{q.tier} quest</span>
            <p className="quest-text">{q.text}</p>
            <p className="quest-note">{q.note}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const ATTRS = [
  { id: 'wisdom', Icon: MoonStars, name: 'Wisdom', from: 'A good night of sleep counts as real progress.', gain: '+1 WIS', cls: 'a-accent c3' },
  { id: 'strength', Icon: Barbell, name: 'Strength', from: 'Gym and strength sessions.', gain: '+1 STR', cls: 'a-soft c3' },
  { id: 'dexterity', Icon: PersonSimpleRun, name: 'Dexterity', from: 'A brisk walk or a light run.', gain: '+1 DEX', cls: 'a-stage c2' },
  { id: 'constitution', Icon: Heartbeat, name: 'Constitution', from: 'Any sport you enjoy.', gain: '+1 CON', cls: 'a-plain c2' },
  { id: 'charisma', Icon: UsersThree, name: 'Charisma', from: 'Doing it together.', gain: '+1 CHA', cls: 'a-soft c2' },
  { id: 'intelligence', Icon: BookOpenText, name: 'Intelligence', from: 'Reading, learning and calm moments. Never lost, never reset.', gain: '+1 INT', cls: 'a-dots c6' },
];

function Attributes() {
  return (
    <section className="wrap attrs">
      <Reveal>
        <h2>Six attributes, all earned outside the game.</h2>
        <p className="sub">Nothing ever drops. Showing up always adds something.</p>
      </Reveal>
      <div className="bento">
        {ATTRS.map(({ id, Icon, name, from, gain, cls }, i) => (
          <Reveal key={id} className={`cell ${cls}`} delay={i * 70}>
            <Icon size={34} weight="duotone" aria-hidden />
            <h3>{name}</h3>
            <p>{from}</p>
            <span className="chip">{gain}</span>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function GearSection() {
  return (
    <section className="band soft" id="hero">
      <div className="wrap gear">
        <Reveal className="gear-shot">
          <img src="/img/hero-menu.jpg" width="1400" height="1035" loading="lazy" alt="The Hero menu: a rotating 3D knight, level and XP, six attributes, equipped gear and the next unlocks." />
        </Reveal>
        <Reveal className="gear-copy" delay={120}>
          <h2>Wear what you earned.</h2>
          <p>New gear unlocks as your attributes grow. Dress your Hero on the phone and watch the town change.</p>
          <Cta href={WORLD_URL}>Enter the world</Cta>
        </Reveal>
      </div>
    </section>
  );
}

const STEPS = [
  { Icon: DeviceMobile, title: 'Install Expo Go', text: 'The Companion runs inside it, no store account needed.' },
  { Icon: QrCode, title: 'Open the Companion', text: 'Tap Get the app on your phone and open the link in Expo Go.' },
  { Icon: LinkSimple, title: 'Pair with your code', text: 'Type the five characters shown under your Hero in town.' },
];

function AppSection() {
  return (
    <section className="wrap app" id="app">
      <div className="app-main">
        <Reveal className="app-copy">
          <h2>Carry your Hero in your pocket.</h2>
          <p>The Companion counts your steps, logs a glass of water and keeps your Hero in sync with town. Only today's total leaves your phone.</p>
          <Cta href={APP_URL}>Get the app</Cta>
          <small>iPhone today. Android is next.</small>
        </Reveal>
        <ol className="steps">
          {STEPS.map(({ Icon, title, text }, i) => (
            <Reveal as="li" key={title} delay={i * 90}>
              <span className="step-icon"><Icon size={26} weight="duotone" aria-hidden /></span>
              <div><h3>{title}</h3><p>{text}</p></div>
            </Reveal>
          ))}
        </ol>
      </div>
      <Reveal className="phones" delay={150}>
        <img src="/img/phone-hero.jpg" width="780" height="1688" loading="lazy" alt="The Companion's Hero tab: your character, level, XP bar and six attribute tiles." />
        <img src="/img/phone-look.jpg" width="780" height="1688" loading="lazy" alt="The Companion's Look tab: skin, hair style, hair colour and tunic pickers." />
      </Reveal>
    </section>
  );
}

function Finale() {
  return (
    <section className="finale">
      <Reveal className="wrap">
        <h2>Your Hero is waiting in town.</h2>
        <Cta href={WORLD_URL}>Enter the world</Cta>
      </Reveal>
    </section>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main>
        <HeroSection />
        <QuestSection />
        <Attributes />
        <GearSection />
        <AppSection />
        <Finale />
      </main>
      <footer className="foot wrap">
        <span>Made at AI Health Hack #2, Play track.</span>
        <span>The demo runs on synthetic data. Nothing here is medical advice.</span>
      </footer>
    </>
  );
}
