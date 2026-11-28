import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, Barbell, BookOpenText, DeviceMobile, HandHeart, Heartbeat, LinkSimple, MoonStars, Mountains, PersonSimpleRun, QrCode, Scales, ShieldCheck, Sword, TrendUp, UsersThree,
} from '@phosphor-icons/react';

// Where the live world and the Companion download live. Set at build time on Qovery (see site/README.md).
const WORLD_URL = import.meta.env.VITE_WORLD_URL || 'https://http-z54c94066-z1d34a311-gtw.z3bfa4a28.rustrocks.me';
const APP_URL = import.meta.env.VITE_COMPANION_URL || '#app';

// Real captures of the running app, rendered at 3x and exported as WebP at several widths: name -> [width, height, widths].
// Bump when the captures change: /img/ is cached for a day under stable file names.
const IMG_V = '3';
const IMG = {
  town: [3840, 2400, [1200, 1800, 2400]],
  forge: [2646, 1782, [1000, 1600, 2200]],
  dungeon: [2280, 1935, [600, 1000, 1560]],
  menu: [2586, 1254, [800, 1200, 1700]],
  learn: [1170, 2532, [585, 1170]],
  quest: [1170, 873, [585, 1170]],
  nudge: [1170, 318, [585, 1170]],
};

function Pic({ name, sizes, alt, eager = false }) {
  const [w, h, widths] = IMG[name];
  return (
    <img
      src={`/img/${name}-${widths[Math.floor(widths.length / 2)]}.webp?v=${IMG_V}`}
      srcSet={widths.map((x) => `/img/${name}-${x}.webp?v=${IMG_V} ${x}w`).join(', ')}
      sizes={sizes} width={w} height={h} alt={alt}
      loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : undefined}
    />
  );
}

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
      <a className="brand" href="#top"><span className="mark"><Mountains size={18} weight="fill" aria-hidden /></span>Heroes of Lumière</a>
      <nav aria-label="Sections">
        <a href="#together">Together</a>
        <a href="#loop">How it works</a>
        <a href="#quest">Daily quest</a>
        <a href="#hero">Your Hero</a>
        <a href="#care">Care rules</a>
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
        <p className="eyebrow">Health prevention, as a multiplayer game</p>
        <h1>Healthy habits, played together.</h1>
        <p className="lead">Bring your own Hero into a shared 3D town where real sleep, walks and water level you up.</p>
        <div className="actions">
          <Cta href={WORLD_URL}>Enter the world</Cta>
          <Cta href={APP_URL} ghost>Get the app</Cta>
        </div>
      </div>
      <div className="hero-shot">
        <div className="hero-frame">
          <Pic name="town" eager sizes="(max-width: 900px) 100vw, 56vw" alt="A knight Hero in the town square beside the fountain, with the inn, the Catacombes dungeon portal, a neighbour Hero, the minimap and the action bar." />
        </div>
        <div className="hero-quest">
          <Pic name="quest" eager sizes="(max-width: 900px) 46vw, 20vw" alt="The Companion's Today's Quest card on a normal day: Grow Intelligence with a calm minute, the town quiz or some reading." />
        </div>
      </div>
    </section>
  );
}

const PILLARS = [
  { Icon: UsersThree, title: 'Share the town', text: 'Every real gain makes your Hero cheer for everyone nearby. Chat, shop and meet new neighbours at the cafe.' },
  { Icon: Sword, title: 'Play together', text: 'Add friends, send them cheers and invite them to a dungeon, up to eight Heroes with a Party bonus.' },
  { Icon: Scales, title: 'Fair for everyone', text: 'Parties are matched by level, never by raw step counts, so nobody gets left behind.' },
];

function Community() {
  return (
    <section className="wrap community" id="together">
      <Reveal className="community-head">
        <h2>Healthy habits are easier with company.</h2>
        <p>Most health games are a solo grind. Here your Hero lives in a shared town full of other people's Heroes.</p>
      </Reveal>
      <Reveal className="community-shots" delay={100}>
        <div className="community-shot forge">
          <Pic name="forge" sizes="(max-width: 900px) 94vw, 640px" alt="The Hero Forge: a live 3D knight you can customize with archetype, banner colour and gear before entering town." />
        </div>
        <div className="community-shot dungeon">
          <Pic name="dungeon" sizes="(max-width: 900px) 70vw, 380px" alt="Choose a Dungeon: four biomes from easy to epic, and a Play with Friends box to share an invite link or join a live lobby, up to eight Heroes." />
        </div>
      </Reveal>
      <div className="pillars">
        {PILLARS.map(({ Icon, title, text }, i) => (
          <Reveal key={title} delay={i * 90}>
            <span className="step-icon"><Icon size={26} weight="duotone" aria-hidden /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const LOOP = [
  { n: '1', title: 'Live your day', text: 'Sleep, walk, drink water, train, read, see friends. The Companion on your phone counts it.' },
  { n: '2', title: 'Your Hero grows', text: 'Each habit feeds one attribute. Steps become Dexterity, a good night becomes Wisdom, water becomes Mana.' },
  { n: '3', title: 'Play it with friends', text: 'Take that strength into the Catacombs, alone or with up to eight Heroes. Friends make the party stronger.' },
];

function LoopSection() {
  return (
    <section className="wrap loop" id="loop">
      <Reveal>
        <h2>The only way to level up is outside the game.</h2>
        <p className="sub">No grinding, no shop for stats. The game is the reward, your day is the controller.</p>
      </Reveal>
      <ol className="loop-grid">
        {LOOP.map(({ n, title, text }, i) => (
          <Reveal as="li" key={n} delay={i * 90}>
            <span className="loop-n" aria-hidden>{n}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

const QUESTS = {
  rested: { label: 'Slept well', tier: 'Bold', title: 'Grow Dexterity', text: 'A brisk walk or a light run, a little further than usual.', note: 'You woke up ready, so today stretches you a bit.' },
  okay: { label: 'So-so night', tier: 'Normal', title: 'Grow Constitution', text: 'A usual session, at your own pace.', note: 'A steady day. Walk, swim or do yoga, whatever you enjoy.' },
  rough: { label: 'Rough night', tier: 'Rest', title: 'Rest is the quest', text: 'A ten-minute stretch, or nothing at all.', note: 'Same reward, and your streak stays safe.' },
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
            <p className="quest-title">{q.title}</p>
            <p className="quest-text">{q.text}</p>
            <p className="quest-note">{q.note}</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const ATTRS = [
  { id: 'wisdom', Icon: MoonStars, name: 'Wisdom', from: 'A good night of sleep, or yoga. In the dungeon it becomes your shield.', gain: 'Sleep', cls: 'a-accent c3' },
  { id: 'strength', Icon: Barbell, name: 'Strength', from: 'Gym and strength training. It becomes your attack.', gain: 'Gym', cls: 'a-soft c3' },
  { id: 'dexterity', Icon: PersonSimpleRun, name: 'Dexterity', from: 'Running, cycling, brisk walks. It becomes your speed.', gain: 'Steps', cls: 'a-stage c2' },
  { id: 'constitution', Icon: Heartbeat, name: 'Constitution', from: 'Any sport you enjoy, swimming included. It becomes your health.', gain: 'Any sport', cls: 'a-plain c2' },
  { id: 'charisma', Icon: UsersThree, name: 'Charisma', from: 'Doing any of it with others. It heals and revives your party.', gain: 'Together', cls: 'a-soft c2' },
  { id: 'intelligence', Icon: BookOpenText, name: 'Intelligence', from: 'Meditation, reading and the town quiz. It sharpens your critical hits.', gain: 'Calm and learning', cls: 'a-dots c6' },
];

function Attributes() {
  return (
    <section className="wrap attrs">
      <Reveal>
        <h2>Six attributes, built by real habits.</h2>
        <p className="sub">Each one turns into a real power in the dungeon. Nothing ever drops, and showing up always adds something.</p>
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
          <Pic name="menu" sizes="(max-width: 900px) 94vw, 560px" alt="The Hero menu: Mira the knight at level 2, her XP bar, and six attributes with the power each one gives in the dungeon." />
        </Reveal>
        <Reveal className="gear-copy" delay={120}>
          <h2>Wear what you earned.</h2>
          <p>Every habit turns into a live power and new gear. Equip it on the phone and watch it appear in town.</p>
          <Cta href={WORLD_URL}>Enter the world</Cta>
        </Reveal>
      </div>
    </section>
  );
}

function DungeonSection() {
  return (
    <section className="wrap gear flip" id="dungeons">
      <Reveal className="gear-copy">
        <h2>Then spend it with friends.</h2>
        <p>Four dungeons under the Catacombs, from a sunlit meadow to a floating citadel. Go solo or bring up to eight Heroes. A party of friends hits harder, so the best strategy is to move together.</p>
        <Cta href={WORLD_URL}>Enter the world</Cta>
      </Reveal>
      <Reveal className="gear-shot" delay={120}>
        <img src={`/img/dungeons.jpg?v=${IMG_V}`} width="1600" height="1000" loading="lazy" alt="The dungeon picker in town: Whispering Meadow, Shadow Crypt, Ember Caldera and Astral Citadel, with a party code to play with friends." />
      </Reveal>
    </section>
  );
}

const CARE = [
  { Icon: HandHeart, title: 'Rest is a valid answer', text: 'A rough night makes the quest smaller, with the same reward. Your streak stays safe.' },
  { Icon: TrendUp, title: 'Consistency beats volume', text: 'Daily rewards are capped. Go past the cap and the game says: "That counts for today already. Rest is progress too."' },
  { Icon: Sword, title: 'No shame, no loss', text: 'Attributes never drop. Your quest is sized against your own 14-day baseline, never against anyone else.' },
  { Icon: ShieldCheck, title: 'A game, not a doctor', text: 'No diagnosis and no medical advice. These rules are enforced in code, never left to a prompt.' },
];

function CareSection() {
  return (
    <section className="band" id="care">
      <div className="wrap">
        <Reveal>
          <h2>Kind by design.</h2>
          <p className="sub">Most health games reward whoever pushes hardest. This one is built so it can never push someone who is run down.</p>
        </Reveal>
        <div className="care-grid">
          {CARE.map(({ Icon, title, text }, i) => (
            <Reveal key={title} className="care-item" delay={i * 70}>
              <span className="step-icon"><Icon size={26} weight="duotone" aria-hidden /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { Icon: DeviceMobile, title: 'Install Expo Go', text: 'The Companion runs inside it, no store account needed.' },
  { Icon: QrCode, title: 'Open the Companion', text: 'Tap Get the app on your phone and open the link in Expo Go.' },
  { Icon: LinkSimple, title: 'Sign in or create a Hero', text: 'Use your game name and password, or the five-letter code shown under your Hero in town.' },
];

function AppSection() {
  return (
    <section className="wrap app" id="app">
      <div className="app-main">
        <Reveal className="app-copy">
          <h2>Carry your Hero in your pocket.</h2>
          <p>The Lumière Companion counts your steps and push-ups, logs a glass of water and keeps your Hero in sync with town. Reminders are gentle.</p>
          <Cta href={APP_URL}>Get the app</Cta>
          <small>iPhone and Android. Only daily totals and what you log leave your phone.</small>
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
        <Pic name="learn" sizes="(max-width: 900px) 40vw, 210px" alt="The Companion's Learn tab: a town-wide quiz question that everyone in town answers at once." />
        <Pic name="nudge" sizes="(max-width: 900px) 50vw, 300px" alt="The Companion's reminder setting: a gentle morning nudge, once a day, and skipping costs nothing." />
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
      <a className="skip" href="#main">Skip to content</a>
      <Nav />
      <main id="main">
        <HeroSection />
        <Community />
        <LoopSection />
        <QuestSection />
        <Attributes />
        <GearSection />
        <DungeonSection />
        <CareSection />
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
