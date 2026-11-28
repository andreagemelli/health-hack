// The Hero menu on the phone. Four tabs:
// Hero (the 3D Hero, its Attributes, gear and look) · Train (today's Just-Right Quest and what grows each Attribute) ·
// Learn (the live town quiz written by Claude, and Calm) · Settings (link, permissions, reminders, Apple Watch).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Accelerometer, Pedometer } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import {
  Barbell, Bell, Bicycle, BookOpen, Brain, CaretDown, CaretUp, CheckCircle, Drop, Flower, ForkKnife, GearSix, House,
  Crosshair, Crown, Diamond, Fire, HardHat, Leaf, MagicWand, PawPrint, Shield, ShieldStar, Sparkle, Sun, Sword, Waves, Wind,
  Cloud, Flag, Knife, PaintBrush, ShieldCheckered,
  ChatCircleDots, Church, Coffee, PaperPlaneRight, PencilSimple, Trash,
  LinkBreak, Lock, Moon, PersonSimpleRun, PersonSimpleWalk, ShieldCheck, Sneaker, SwimmingPool, Target, Users, Watch, WifiSlash, SoccerBall,
} from 'phosphor-react-native';
import Quiz from './Quiz';
import Meditate from './Meditate';
import { ATTR, F, gainLabels } from './theme';

const SEND_EVERY_MS = 3000;
const SHEET_EVERY_MS = 4000;
const STEP_MILESTONE = 2500;
const TABS = [['hero', 'Hero', House], ['train', 'Train', Barbell], ['learn', 'Learn', Brain], ['settings', 'Settings', GearSix]];
const ICONS = {
  run: PersonSimpleRun, walk: PersonSimpleWalk, cycling: Bicycle, swim: SwimmingPool, gym: Barbell, yoga: Flower,
  team: SoccerBall, water: Drop, cooking: ForkKnife, mind: BookOpen, social: Users, sleep: Moon, meditate: Flower, quiz: Brain,
};
const IN_LEARN = { meditate: 'calm', quiz: 'quiz' }; // these happen in the Learn tab, not as a tap-to-log
const TILE_KINDS = new Set(['sport', 'checkin', 'rest']);
const SLOT_NAMES = { weapon: 'Weapon', shield: 'Shield', head: 'Head', cape: 'Cape' };
const MODEL_NAMES = { knight: 'Knight', barbarian: 'Barbarian', mage: 'Mage', rogue: 'Rogue', rogue_hooded: 'Hooded rogue' };
const TIER = { Rest: 'Rest day', Light: 'Light day', Normal: 'Normal day', Bold: 'Bold day' };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// Step detection from raw acceleration, for when the system pedometer is off limits (Expo Go on Android has no
// Physical activity permission). Each step is a bump in total acceleration: smooth it, count a step when it rises
// past HIGH (in g), re-arm once it falls back under LOW. MIN_GAP_MS caps it at ~3 steps/s so shaking can't farm steps.
const HIGH = 1.12, LOW = 1.03, MIN_GAP_MS = 300;
function watchAccelSteps(onCount) {
  let smooth = 1, armed = true, last = 0, count = 0;
  Accelerometer.setUpdateInterval(40);
  return Accelerometer.addListener(({ x, y, z }) => {
    smooth = smooth * 0.75 + Math.sqrt(x * x + y * y + z * z) * 0.25;
    const now = Date.now();
    if (armed && smooth > HIGH && now - last > MIN_GAP_MS) { armed = false; last = now; onCount(++count); }
    else if (!armed && smooth < LOW) armed = true;
  });
}

export default function HeroHome({ t, scheme, code, server, initial, onUnlink }) {
  const [sheet, setSheet] = useState(initial);
  const [tab, setTab] = useState('hero');
  const [learn, setLearn] = useState('quiz');
  const [steps, setSteps] = useState(null);
  const [motion, setMotion] = useState('pending');
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState(null); // { title, chips }
  const toastY = useRef(new Animated.Value(-400)).current;
  const sent = useRef(-1);

  const api = useCallback((path, body) =>
    fetch(`${server}${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined)
      .then((r) => { if (!r.ok && r.status !== 400) throw new Error(String(r.status)); return r.json(); }), [server]);

  const refresh = useCallback(() => api(`/api/companion/${code}`).then((s) => { setSheet(s); setOffline(false); }).catch(() => setOffline(true)), [api, code]);
  useEffect(() => { const id = setInterval(refresh, SHEET_EVERY_MS); return () => clearInterval(id); }, [refresh]);

  // A contribution just landed: show exactly what it did to the Hero.
  const celebrate = useCallback((title, gains, extra = []) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setToast({ title, chips: [...gainLabels(gains), ...extra] });
    toastY.setValue(-400);
    Animated.sequence([
      Animated.spring(toastY, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 8 }),
      Animated.delay(2600),
      Animated.timing(toastY, { toValue: -400, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [toastY]);

  const gearName = (id) => sheet.gear.find((g) => g.id === id)?.name;
  const handle = useCallback((r) => {
    if (r?.sheet) setSheet(r.sheet); else refresh();
    if (r?.counted === false) return celebrate(r.message || 'Already counted today', {});
    if (r?.entry) {
      const extra = [...(r.leveledUp ? ['Level up!'] : []), ...(r.unlocked || []).map((id) => `Unlocked ${gearName(id) || id}`)];
      celebrate(r.entry.label, r.entry.gains, extra);
    }
  }, [celebrate, refresh, sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  const log = (type, withOthers = false, details = {}) => api(`/api/companion/${code}/activity`, { type, withOthers, ...details }).then(handle).catch(() => setOffline(true));
  const go = (id) => { if (IN_LEARN[id]) { setLearn(IN_LEARN[id]); setTab('learn'); } else log(id); };

  // Live steps from the phone's motion sensor. Every 2,500 steps of the day grow the Hero (the server decides).
  // iPhone (CoreMotion) knows today's history. Android's step sensor doesn't, so it resumes from the day total the
  // server already has (it only ever goes up) and adds live steps; in Expo Go it counts them from the accelerometer.
  // ponytail: Health Connect (needs our own APK) would give Android the real day total.
  useEffect(() => {
    let sub;
    let cancelled = false;
    (async () => {
      if (Platform.OS === 'ios') {
        const { granted } = await Pedometer.requestPermissionsAsync();
        if (!granted) return setMotion('denied');
        if (!(await Pedometer.isAvailableAsync())) return setMotion('unavailable');
        const base = (await Pedometer.getStepCountAsync(startOfToday(), new Date())).steps;
        if (cancelled) return;
        setSteps(base);
        setMotion('ok');
        sub = Pedometer.watchStepCount((r) => setSteps(base + r.steps));
        return;
      }
      const { granted } = await Pedometer.requestPermissionsAsync().catch(() => ({ granted: false }));
      const pedometer = granted && (await Pedometer.isAvailableAsync().catch(() => false));
      if (cancelled) return;
      const base = initial?.steps || 0;
      setSteps(base);
      setMotion('ok');
      sub = pedometer
        ? Pedometer.watchStepCount((r) => setSteps(base + r.steps))
        : watchAccelSteps((n) => setSteps(base + n));
    })().catch(() => setMotion('unavailable'));
    return () => { cancelled = true; sub?.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (steps === null) return;
    const id = setInterval(async () => {
      if (steps === sent.current) return;
      try {
        const r = await api('/api/ingest', { code, steps });
        sent.current = steps;
        setOffline(false);
        for (const e of r.grown || []) celebrate(e.label, e.gains, e.unlocked?.map((g) => `Unlocked ${gearName(g) || g}`));
        if (r.grown?.length) refresh();
      } catch { setOffline(true); }
    }, SEND_EVERY_MS);
    return () => clearInterval(id);
  }, [steps, api, code]); // eslint-disable-line react-hooks/exhaustive-deps

  const props = { t, sheet, log, go, api, code, server, steps, motion, setSheet, handle, celebrate };

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{sheet.name}</Text>
          <Text style={[styles.small, { color: t.muted }]}>Level {sheet.level} {MODEL_NAMES[sheet.model] || sheet.heroClass}</Text>
        </View>
        <View style={[styles.pill, { backgroundColor: t.soft }]}>
          {sheet.online && <View style={[styles.dot, { backgroundColor: t.ok }]} />}
          <Text style={[styles.pillText, { color: t.text }]}>{sheet.online ? 'In town' : 'Not in town'}</Text>
        </View>
      </View>
      {offline && (
        <View style={[styles.banner, { backgroundColor: t.surface, borderColor: t.line }]}>
          <WifiSlash size={18} color={t.warn} />
          <Text style={[styles.small, styles.flex, { color: t.text }]}>Offline. Steps keep counting and sync when you're back.</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {tab === 'hero' && <HeroTab {...props} />}
        {tab === 'train' && <TrainTab {...props} />}
        {tab === 'learn' && <LearnTab {...props} sub={learn} setSub={setLearn}
          onQuiz={() => { refresh(); celebrate('Right answer', { intelligence: 1 }); }}
          onCalm={(msg, r) => { refresh(); if (r?.entry) celebrate(r.entry.label, r.entry.gains); }} />}
        {tab === 'settings' && <SettingsTab {...props} onUnlink={onUnlink} />}
      </ScrollView>

      <View style={[styles.tabs, { backgroundColor: t.surface, borderTopColor: t.line }]}>
        {TABS.map(([k, label, Icon]) => {
          const on = tab === k;
          return (
            <Pressable key={k} onPress={() => { setTab(k); Haptics.selectionAsync().catch(() => {}); }} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Icon size={24} color={on ? t.accent : t.muted} weight={on ? 'fill' : 'regular'} />
              <Text style={[styles.tabText, { color: on ? t.accent : t.muted, fontFamily: on ? F.semi : F.medium }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {toast && (
        <Animated.View pointerEvents="none" style={[styles.toast, { backgroundColor: t.accent, transform: [{ translateY: toastY }] }]}>
          <Text style={[styles.toastTitle, { color: t.onAccent }]}>{toast.title}</Text>
          <View style={styles.chips}>
            {toast.chips.map((c) => (
              <View key={c} style={[styles.chip, { backgroundColor: '#ffffff2e' }]}><Text style={[styles.chipText, { color: t.onAccent }]}>{c}</Text></View>
            ))}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// The same KayKit Hero as in town, drawn by the server's /hero viewer page (src/HeroViewer.jsx).
// webRef lets the Hero tab try gear on (window.heroTry) and refresh right after an equip (window.heroReload).
// The WebView stays invisible until the viewer says the Hero is drawn, and can't navigate anywhere else:
// the app never shows the website's own screens (login, town). No viewer on the server -> a native card instead.
const VIEWER_WAIT_MS = 12000;
export function HeroStage({ t, server, code, height = 300, webRef, children, bleed = false }) {
  const [state, setState] = useState('loading'); // loading | ready | missing
  const viewer = `${server}/hero?code=${code}`;
  useEffect(() => {
    setState('loading');
    const id = setTimeout(() => setState((s) => (s === 'ready' ? s : 'missing')), VIEWER_WAIT_MS);
    return () => clearTimeout(id);
  }, [viewer]);
  return (
    <View style={[styles.stage, bleed && styles.bleed, { backgroundColor: t.stage, height }]}>
      {state !== 'missing' && (
        <WebView ref={webRef} source={{ uri: `${viewer}&bg=${encodeURIComponent(t.stage)}` }}
          style={{ backgroundColor: 'transparent', opacity: state === 'ready' ? 1 : 0 }}
          onMessage={(e) => e.nativeEvent.data === 'hero-ready' && setState('ready')}
          onShouldStartLoadWithRequest={(r) => r.url.startsWith(`${server}/hero?`)}
          scrollEnabled={false} bounces={false} overScrollMode="never" originWhitelist={['*']} />
      )}
      {state === 'loading' && <ActivityIndicator style={StyleSheet.absoluteFill} color={t.accent} />}
      {state === 'missing' && (
        <View style={[StyleSheet.absoluteFill, styles.stageFallback]}>
          <ShieldCheck size={56} color={t.accent} weight="fill" />
          <Text style={[styles.label, { color: t.text }]}>Your Hero is linked</Text>
          <Text style={[styles.tiny, styles.centerText, { color: t.muted }]}>This server can't draw the 3D Hero yet. Check the server address on the link screen.</Text>
        </View>
      )}
      {children}
    </View>
  );
}

function Section({ t, title, children, collapsible = false }) {
  const [open, setOpen] = useState(!collapsible);
  const Caret = open ? CaretUp : CaretDown;
  return (
    <View style={styles.field}>
      <Pressable disabled={!collapsible} onPress={() => setOpen((v) => !v)} style={styles.between} accessibilityRole={collapsible ? 'button' : undefined}>
        <Text style={[styles.h2, { color: t.text }]}>{title}</Text>
        {collapsible && <Caret size={20} color={t.muted} />}
      </Pressable>
      {open && children}
    </View>
  );
}

// Gear icons by name (server/gear.js), the same Phosphor icons the world draws (src/icons.jsx).
const GEAR_ICON = { Sword, Sun, Crosshair, MagicWand, Shield, ShieldCheck, ShieldStar, PawPrint, HardHat, Sparkle, Leaf, Crown, Wind, Waves, Diamond, Fire, PaintBrush, Flower, Knife, ShieldCheckered, Flag, Cloud };
const SLOT_ICON = { weapon: Sword, shield: Shield, head: Crown, cape: Wind };
const GearGlyph = ({ name, slot, size, color }) => { const I = GEAR_ICON[name] || SLOT_ICON[slot] || Sword; return <I size={size} color={color} weight="fill" />; };
const RARITY = { common: '#7a7891', rare: '#2f7de1', epic: '#9b4dff' };

function HeroTab({ t, sheet, api, code, server, setSheet }) {
  const web = useRef(null);
  const [slot, setSlot] = useState('weapon');
  const [trying, setTrying] = useState(null); // a locked piece shown on the 3D Hero
  const pct = Math.round((sheet.xpInto / sheet.xpPerLevel) * 100);
  const js = (code_) => web.current?.injectJavaScript(`${code_};true;`);
  const tryOn = (patch) => js(`window.heroTry && window.heroTry(${JSON.stringify(patch)})`);
  const set = (patch) => {
    setSheet((s) => ({ ...s, ...patch }));
    Haptics.selectionAsync().catch(() => {});
    api(`/api/companion/${code}/look`, patch).then((r) => { setSheet(r); js('window.heroReload && window.heroReload()'); }).catch(() => {});
  };
  const pick = (g) => {
    Haptics.selectionAsync().catch(() => {});
    tryOn({ [g.slot]: g.id }); // shows at once on the 3D Hero
    if (!g.unlocked) return setTrying(g);
    setTrying(null);
    setSheet((s) => ({ ...s, loadout: { ...s.loadout, [g.slot]: g.id } }));
    api(`/api/companion/${code}/equip`, { slot: g.slot, id: g.id })
      .then((r) => { if (!r.error) setSheet(r); tryOn({}); js('window.heroReload && window.heroReload()'); }).catch(() => {});
  };
  const backToMine = () => { setTrying(null); tryOn({}); };
  const equipped = (sl) => sheet.gear.find((g) => g.id === sheet.loadout[sl]);
  const pieces = sheet.gear.filter((g) => g.slot === slot);

  return (
    <>
      <HeroStage t={t} server={server} code={code} height={400} webRef={web} bleed>
        <View style={styles.stageTop} pointerEvents="none">
          <View style={[styles.lvlBadge, { backgroundColor: t.accent }]}><Text style={[styles.lvlText, { color: t.onAccent }]}>Lv {sheet.level}</Text></View>
          <Text style={[styles.label, { color: t.text }]}>{MODEL_NAMES[sheet.model] || sheet.heroClass}</Text>
        </View>
        {trying && (
          <View style={[styles.tryBar, { backgroundColor: t.surface }]}>
            <View style={styles.flex}>
              <Text style={[styles.label, { color: t.text }]}>Trying on {trying.name}</Text>
              <Text style={[styles.tiny, { color: t.muted }]}>Unlocks at {trying.label} ({trying.have}/{trying.need}). Real life earns it.</Text>
            </View>
            <Pressable onPress={backToMine} accessibilityRole="button" style={[styles.choice, { backgroundColor: t.soft }]}>
              <Text style={[styles.chipText, { color: t.text }]}>My gear</Text>
            </Pressable>
          </View>
        )}
      </HeroStage>

      <View style={styles.field}>
        <View style={[styles.xpTrack, { backgroundColor: t.soft }]}><View style={[styles.xpFill, { width: `${pct}%`, backgroundColor: '#ffb84d' }]} /></View>
        <View style={styles.between}>
          <Text style={[styles.small, { color: t.muted }]}>{sheet.xpInto} / {sheet.xpPerLevel} XP to level {sheet.level + 1}</Text>
          <Text style={[styles.small, { color: t.muted }]}>Mana {sheet.manaPool}/{sheet.maxMana} · Cooking {sheet.cooking} · {sheet.ecus ?? 0} Écus</Text>
        </View>
      </View>

      <Text style={[styles.h2, { color: t.text }]}>Gear, earned in real life</Text>
      <View style={styles.slotRow}>
        {Object.entries(SLOT_NAMES).map(([sl, name]) => {
          const on = slot === sl;
          const e = equipped(sl);
          return (
            <Pressable key={sl} onPress={() => { setSlot(sl); backToMine(); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[styles.slot, { backgroundColor: on ? t.accent : t.surface, borderColor: on ? t.accent : t.line }]}>
              <GearGlyph name={e?.icon} slot={sl} size={24} color={on ? t.onAccent : t.accent} />
              <Text style={[styles.tiny, { color: on ? t.onAccent : t.muted, fontFamily: F.semi }]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gearRow}>
        {(slot === 'head' || slot === 'cape') && (
          <Pressable onPress={() => pick({ slot, id: '', unlocked: true })} style={[styles.gear, { backgroundColor: t.surface, borderColor: !sheet.loadout[slot] ? t.accent : t.line, borderWidth: !sheet.loadout[slot] ? 3 : 1 }]}>
            <View style={[styles.gearIconWrap, { backgroundColor: t.soft }]}><Text style={[styles.label, { color: t.muted }]}>—</Text></View>
            <Text style={[styles.label, { color: t.text }]}>None</Text>
          </Pressable>
        )}
        {pieces.map((g) => {
          const on = sheet.loadout[slot] === g.id;
          const tried = trying?.id === g.id;
          return (
            <Pressable key={g.id} onPress={() => pick(g)} accessibilityLabel={`${g.name}, ${g.unlocked ? (on ? 'equipped' : 'tap to equip') : 'locked, tap to try on'}`}
              style={[styles.gear, { backgroundColor: t.surface, borderColor: on || tried ? t.accent : t.line, borderWidth: on || tried ? 3 : 1 }]}>
              <View style={[styles.gearIconWrap, { backgroundColor: g.color + '33' }]}>
                <View style={!g.unlocked && styles.dim}><GearGlyph name={g.icon} slot={g.slot} size={28} color={RARITY[g.rarity]} /></View>
                {!g.unlocked && <View style={[styles.lock, { backgroundColor: t.text }]}><Lock size={11} color={t.bg} weight="fill" /></View>}
              </View>
              <Text style={[styles.label, { color: t.text }]} numberOfLines={1}>{g.name}</Text>
              <Text style={[styles.tiny, { color: RARITY[g.rarity], fontFamily: F.semi }]}>{g.rarity.toUpperCase()}{g.glow ? ' · glows' : ''}</Text>
              {g.unlocked
                ? <Text style={[styles.tiny, { color: on ? t.ok : t.muted }]}>{on ? 'Equipped' : 'Tap to equip'}</Text>
                : (
                  <>
                    <View style={[styles.miniTrack, { backgroundColor: t.soft }]}><View style={[styles.miniFill, { width: `${Math.min(100, (g.have / g.need) * 100)}%`, backgroundColor: t.accent }]} /></View>
                    <Text style={[styles.tiny, { color: t.muted }]}>{g.label} · {g.have}/{g.need}</Text>
                  </>
                )}
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.h2, { color: t.text }]}>Attributes</Text>
      <View style={styles.grid}>
        {Object.entries(ATTR).map(([k, a]) => (
          <View key={k} style={[styles.attr, { backgroundColor: t.surface, borderColor: t.line }]}>
            <Text style={[styles.attrShort, { color: t.accent }]}>{a.short}</Text>
            <Text style={[styles.attrValue, { color: t.text }]}>{sheet.attributes[k]}</Text>
            <Text style={[styles.tiny, { color: t.muted }]}>{a.from}</Text>
          </View>
        ))}
      </View>

      <Section t={t} title="Customise" collapsible>
        <Text style={[styles.label, { color: t.text }]}>Hero</Text>
        <View style={styles.chips}>
          {(sheet.look.models || []).map((m) => (
            <Pressable key={m} onPress={() => set({ model: m })} style={[styles.choice, { backgroundColor: sheet.model === m ? t.accent : t.soft }]}>
              <Text style={[styles.chipText, { color: sheet.model === m ? t.onAccent : t.text }]}>{MODEL_NAMES[m] || m}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.label, { color: t.text }]}>Banner colour</Text>
        <View style={styles.swatches}>
          {sheet.look.tunics.map((c) => (
            <Pressable key={c} onPress={() => set({ color: c })} accessibilityLabel={`Banner colour ${c}`}
              style={[styles.swatch, { backgroundColor: c, borderColor: sheet.color === c ? t.accent : t.line, borderWidth: sheet.color === c ? 3 : 1 }]} />
          ))}
        </View>
        <Text style={[styles.small, { color: t.muted }]}>Changes show on your Hero in town right away.</Text>
      </Section>
    </>
  );
}

function TrainTab({ t, sheet, log, go, steps, motion, api, code, handle, setSheet, celebrate }) {
  const [pushing, setPushing] = useState(false);
  const [editing, setEditing] = useState(null); // { activity } to log something new, or { entry } to edit one
  const act = (id) => sheet.activities.find((a) => a.id === id);
  const toNext = steps === null ? null : STEP_MILESTONE - (steps % STEP_MILESTONE);
  const q = sheet.quest;
  const mine = sheet.log.filter((e) => e.source === 'manual');
  const auto = sheet.log.filter((e) => e.source !== 'manual');

  const save = ({ minutes, note, withOthers }) => {
    if (editing?.entry) {
      api(`/api/companion/${code}/log/${editing.entry.id}`, { minutes, note }).then((r) => r.sheet && setSheet(r.sheet)).catch(() => {});
    } else if (editing?.activity) {
      log(editing.activity.id, withOthers, { minutes, note });
    }
    setEditing(null);
  };
  const remove = () => {
    const e = editing?.entry;
    setEditing(null);
    if (e) api(`/api/companion/${code}/log/${e.id}/delete`, {}).then((r) => { if (r.sheet) { setSheet(r.sheet); celebrate(`Removed: ${e.label}`, {}); } }).catch(() => {});
  };

  const Tile = ({ a }) => {
    const Icon = ICONS[a.id] || Sneaker;
    const done = a.left === 0;
    return (
      <Pressable onPress={() => setEditing({ activity: a })} accessibilityRole="button" accessibilityLabel={`Log ${a.label}`}
        style={({ pressed }) => [styles.tile, { backgroundColor: t.surface, borderColor: t.line, opacity: done ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <View style={[styles.tileIcon, { backgroundColor: t.soft }]}><Icon size={22} color={t.accent} weight="fill" /></View>
        <Text style={[styles.label, { color: t.text }]} numberOfLines={2}>{a.label}</Text>
        <Text style={[styles.tiny, { color: t.muted }]}>{done ? 'Counted today' : `${a.left} left today`}</Text>
      </Pressable>
    );
  };

  const Entry = ({ e }) => (
    <View style={[styles.logRow, { backgroundColor: t.surface, borderColor: t.line }]}>
      <View style={styles.flex}>
        <Text style={[styles.label, { color: t.text }]}>{e.label}</Text>
        <Text style={[styles.tiny, { color: t.muted }]}>
          {new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          {e.minutes ? ` · ${e.minutes} min` : ''}{e.note ? ` · ${e.note}` : ''}
        </Text>
        <View style={[styles.chips, styles.mtSmall]}>
          {gainLabels(e.gains).map((c) => (
            <View key={c} style={[styles.chip, { backgroundColor: t.soft }]}><Text style={[styles.chipText, { color: t.accent }]}>{c}</Text></View>
          ))}
        </View>
      </View>
      {e.source === 'manual'
        ? <Pressable onPress={() => setEditing({ entry: e })} accessibilityRole="button" accessibilityLabel={`Edit ${e.label}`} style={[styles.editBtn, { backgroundColor: t.soft }]}><PencilSimple size={18} color={t.accent} weight="bold" /></Pressable>
        : <View style={[styles.chip, { backgroundColor: t.stage }]}><Text style={[styles.chipText, { color: t.text }]}>Auto</Text></View>}
    </View>
  );

  return (
    <>
      {q && (
        <View style={[styles.quest, { backgroundColor: t.accent }]}>
          <View style={styles.inline}>
            {q.done ? <CheckCircle size={22} color={t.onAccent} weight="fill" /> : <Target size={22} color={t.onAccent} weight="fill" />}
            <Text style={[styles.label, { color: t.onAccent }]}>Today's Quest · {TIER[q.difficulty]}</Text>
          </View>
          <Text style={[styles.questTitle, { color: t.onAccent }]}>
            {q.done ? `Done. ${ATTR[q.attribute]?.name} grew today.` : q.difficulty === 'Rest' ? 'Recover and restore' : `Grow ${ATTR[q.attribute]?.name}`}
          </Text>
          <Text style={[styles.small, { color: t.onAccent }]}>{q.how}</Text>
          <View style={styles.chips}>
            {q.suggest.map((id) => {
              const Icon = ICONS[id] || Sneaker;
              const a = act(id);
              return (
                <Pressable key={id} onPress={() => (a && !IN_LEARN[id] ? setEditing({ activity: a }) : go(id))} accessibilityRole="button" style={[styles.questChip, { backgroundColor: '#ffffff2e' }]}>
                  <Icon size={16} color={t.onAccent} weight="fill" />
                  <Text style={[styles.chipText, { color: t.onAccent }]}>{id === 'meditate' ? 'A calm minute' : id === 'quiz' ? 'Town quiz' : a?.label || id}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.tiny, { color: t.onAccent, opacity: 0.85 }]}>{q.why}</Text>
        </View>
      )}

      {/* Part 1: what the phone, the Watch and the game track for you */}
      <View style={styles.sectionHead}>
        <Text style={[styles.h2, { color: t.text }]}>Tracked automatically</Text>
        <Text style={[styles.tiny, { color: t.muted }]}>Phone, Apple Watch and the town do this for you</Text>
      </View>
      <View style={[styles.stepsCard, { backgroundColor: t.stage }]}>
        <View style={styles.inline}>
          <Sneaker size={20} color={t.text} weight="fill" />
          <Text style={[styles.label, { color: t.text }]}>Steps today, live</Text>
        </View>
        {motion === 'ok' && steps !== null ? (
          <>
            <Text style={[styles.bigNumber, { color: t.text }]}>{steps.toLocaleString()}</Text>
            <Text style={[styles.small, { color: t.text }]}>Every 250 steps: +2 XP, and your Hero wanders off in town · {(250 - (steps % 250)).toLocaleString()} to go</Text>
            <Text style={[styles.tiny, { color: t.muted }]}>{toNext.toLocaleString()} more steps grow Dexterity and Constitution</Text>
          </>
        ) : motion === 'pending' ? (
          <View style={[styles.skeleton, { backgroundColor: t.line }]} />
        ) : (
          <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button">
            <Text style={[styles.small, { color: t.warn }]}>{motion === 'denied' ? 'Motion access is off. Tap to turn on Motion & Fitness.' : 'Step counting is not available on this device.'}</Text>
          </Pressable>
        )}
      </View>
      <View style={[styles.stepsCard, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }]}>
        <View style={styles.inline}>
          <Watch size={20} color={t.accent} weight="fill" />
          <Text style={[styles.label, { color: t.text }]}>Sleep and resting heart rate</Text>
        </View>
        <Text style={[styles.small, { color: t.muted }]}>{q?.why || 'From your Apple Watch (Settings). They size today\'s Quest.'}</Text>
      </View>
      <Pressable onPress={() => setPushing(true)} accessibilityRole="button"
        style={({ pressed }) => [styles.stepsCard, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={styles.inline}>
          <Barbell size={20} color={t.accent} weight="fill" />
          <Text style={[styles.label, styles.flex, { color: t.text }]}>Push-ups, counted live</Text>
          <Text style={[styles.label, { color: t.accent }]}>Start</Text>
        </View>
        <Text style={[styles.small, { color: t.muted }]}>Phone on the floor, touch it with your nose on each rep. Your Hero goes to the Arc and swells as you go; every 10 is +1 STR.</Text>
      </Pressable>
      <PushupCounter t={t} open={pushing} onClose={() => setPushing(false)} api={api} code={code} handle={handle} />
      {auto.length > 0 && auto.slice(0, 5).map((e, i) => <Entry key={`${e.id || e.at}-${i}`} e={e} />)}

      {/* Part 2: what the player logs, with a little edit sheet (how long, with whom, a note) */}
      <View style={styles.sectionHead}>
        <Text style={[styles.h2, { color: t.text }]}>Log it yourself</Text>
        <Text style={[styles.tiny, { color: t.muted }]}>Tap an activity, add details, and it turns into XP in town</Text>
      </View>
      {Object.entries(ATTR).map(([k, a]) => {
        const acts = sheet.activities.filter((x) => TILE_KINDS.has(x.kind) && x.grows.includes(k));
        if (!acts.length) return null;
        return (
          <View key={k} style={[styles.attrCard, { backgroundColor: t.surface, borderColor: q?.attribute === k ? t.accent : t.line, borderWidth: q?.attribute === k ? 2 : 1 }]}>
            <View style={styles.between}>
              <View style={styles.inline}>
                <Text style={[styles.attrShort, { color: t.accent }]}>{a.short}</Text>
                <Text style={[styles.label, { color: t.text }]}>{a.name}</Text>
              </View>
              <Text style={[styles.label, { color: t.text }]}>{sheet.attributes[k]}</Text>
            </View>
            {sheet.attributeInfo?.[k] && <Text style={[styles.tiny, { color: t.muted }]}>In town: {sheet.attributeInfo[k].power}</Text>}
            <View style={styles.tiles}>{acts.map((x) => <Tile key={x.id} a={x} />)}</View>
          </View>
        );
      })}
      <View style={[styles.attrCard, { backgroundColor: t.surface, borderColor: t.line }]}>
        <View style={styles.between}>
          <Text style={[styles.label, { color: t.text }]}>Mana and Cooking</Text>
          <Text style={[styles.small, { color: t.muted }]}>Optional</Text>
        </View>
        <View style={styles.tiles}>{['water', 'cooking'].map((id) => act(id) && <Tile key={id} a={act(id)} />)}</View>
        <Text style={[styles.tiny, { color: t.muted }]}>Only water fills Mana. Cooking is a Profession and never required.</Text>
      </View>

      <Text style={[styles.h2, { color: t.text }]}>What grew your Hero today</Text>
      {sheet.log.length === 0 ? (
        <Text style={[styles.body, { color: t.muted }]}>Nothing yet today. Pick one thing above. A rest day is a good day too.</Text>
      ) : (
        <>
          {mine.map((e, i) => <Entry key={`${e.id || e.at}-${i}`} e={e} />)}
          {mine.length === 0 && <Text style={[styles.small, { color: t.muted }]}>Only tracked things so far. What you log shows here, and you can edit or delete it.</Text>}
        </>
      )}

      <LogSheet t={t} editing={editing} onClose={() => setEditing(null)} onSave={save} onDelete={remove} />
    </>
  );
}

// The little edit menu: log a new activity, or fix / delete one you logged. Minutes and notes are for you:
// rewards never depend on volume, showing up is what counts.
const MINUTES = [10, 20, 30, 45, 60, 90];
function LogSheet({ t, editing, onClose, onSave, onDelete }) {
  const e = editing?.entry;
  const a = editing?.activity;
  const [minutes, setMinutes] = useState(null);
  const [note, setNote] = useState('');
  const [withOthers, setWithOthers] = useState(false);
  useEffect(() => {
    setMinutes(e?.minutes ?? (a?.kind === 'sport' ? 30 : null));
    setNote(e?.note ?? '');
    setWithOthers(false);
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!editing) return null;
  const sporty = a ? a.kind === 'sport' && !a.together : false;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetScrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: t.surface }]}>
        <View style={[styles.sheetGrip, { backgroundColor: t.line }]} />
        <Text style={[styles.h2, { color: t.text, marginTop: 0 }]}>{e ? `Edit: ${e.label}` : a.label}</Text>
        <Text style={[styles.label, { color: t.text }]}>How long?</Text>
        <View style={styles.chips}>
          {MINUTES.map((m) => (
            <Pressable key={m} onPress={() => setMinutes(minutes === m ? null : m)} style={[styles.choice, { backgroundColor: minutes === m ? t.accent : t.soft }]}>
              <Text style={[styles.chipText, { color: minutes === m ? t.onAccent : t.text }]}>{m} min</Text>
            </Pressable>
          ))}
        </View>
        {sporty && (
          <View style={styles.between}>
            <View style={styles.inline}><Users size={18} color={t.accent} weight="fill" /><Text style={[styles.label, { color: t.text }]}>With friends (+1 CHA, Écus)</Text></View>
            <Switch value={withOthers} onValueChange={setWithOthers} trackColor={{ true: t.accent }} />
          </View>
        )}
        <TextInput value={note} onChangeText={setNote} placeholder="A note, if you like (where, with whom)" placeholderTextColor={t.muted} maxLength={80}
          style={[styles.noteInput, { color: t.text, backgroundColor: t.soft }]} />
        <Text style={[styles.tiny, { color: t.muted }]}>Rewards don't depend on minutes: showing up is what counts.</Text>
        <Pressable onPress={() => onSave({ minutes, note, withOthers })} accessibilityRole="button" style={[styles.sheetPrimary, { backgroundColor: t.accent }]}>
          <Text style={[styles.label, { color: t.onAccent }]}>{e ? 'Save changes' : 'Log it'}</Text>
        </Pressable>
        {e && (
          <Pressable onPress={onDelete} accessibilityRole="button" style={[styles.inline, styles.sheetDelete]}>
            <Trash size={18} color={t.warn} weight="bold" />
            <Text style={[styles.label, { color: t.warn }]}>Delete this entry</Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

// Nose-tap push-up counter: the whole screen is the button. Each rep goes to the town at once (POST /pushups).
function PushupCounter({ t, open, onClose, api, code, handle }) {
  const [today, setToday] = useState(null);
  const [session, setSession] = useState(0);
  const rep = () => {
    setSession((n) => n + 1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    api(`/api/companion/${code}/pushups`, { reps: 1 }).then((r) => {
      setToday(r.today);
      if (r.set) handle({ ...r.set, sheet: r.sheet });
    }).catch(() => {});
  };
  const close = () => { setSession(0); onClose(); };
  return (
    <Modal visible={open} animationType="slide" onRequestClose={close}>
      <Pressable onPress={rep} style={[styles.fill, styles.pushPad, { backgroundColor: t.accent }]} accessibilityRole="button" accessibilityLabel="Count one push-up">
        <Text style={[styles.pushHint, { color: t.onAccent }]}>Touch with your nose</Text>
        <Text style={[styles.pushCount, { color: t.onAccent }]}>{session}</Text>
        <Text style={[styles.label, { color: t.onAccent }]}>{today === null ? 'Every 10 is +1 Strength' : `${today} today · ${10 - (today % 10)} to the next +1 STR`}</Text>
        <Text style={[styles.small, { color: t.onAccent, opacity: 0.85, textAlign: 'center' }]}>Knees down is great too. Stop whenever you like.</Text>
      </Pressable>
      <Pressable onPress={close} style={[styles.pushDone, { backgroundColor: t.surface }]} accessibilityRole="button">
        <Text style={[styles.label, { color: t.text }]}>Done</Text>
      </Pressable>
    </Modal>
  );
}

// Learn is hosted by two townsfolk of Lumière: Gus runs quiz night at his café, Père Anselme leads the breath
// circle at Notre-Dame. Your Hero walks to them in town, and you can talk to them from here (Claude, care-filtered).
const HOSTS = {
  quiz: { npc: 'gus', name: 'Gus', where: 'Café du Chaudron', Icon: Coffee, color: '#b45309',
    line: 'Quiz night at my café! Answer with the whole town. Your Hero heads over to my terrace.' },
  calm: { npc: 'anselme', name: 'Père Anselme', where: 'Notre-Dame', Icon: Church, color: '#5b52d6',
    line: 'Come sit in the breath circle on the parvis. Breathing together counts double.' },
};

function NpcCard({ t, server, host }) {
  const [reply, setReply] = useState(host.line);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setReply(host.line); setText(''); }, [host]);
  const ask = async () => {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setText('');
    try {
      const r = await fetch(`${server}/api/npc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ npc: host.npc, message }) });
      setReply((await r.json()).reply || host.line);
    } catch { setReply(`${host.name} is busy with another guest. Try again in a moment.`); }
    setBusy(false);
  };
  return (
    <View style={[styles.npcCard, { backgroundColor: t.surface, borderColor: t.line }]}>
      <View style={styles.inline}>
        <View style={[styles.npcAvatar, { backgroundColor: host.color }]}><host.Icon size={22} color="#fff" weight="fill" /></View>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: t.text }]}>{host.name}</Text>
          <Text style={[styles.tiny, { color: t.muted }]}>{host.where} · your Hero walks here in town</Text>
        </View>
      </View>
      <View style={[styles.npcReply, { backgroundColor: t.soft }]}>
        {busy ? <ActivityIndicator color={t.accent} /> : <Text style={[styles.small, { color: t.text }]}>{reply}</Text>}
      </View>
      <View style={styles.npcInputRow}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={ask} placeholder={`Ask ${host.name}…`} placeholderTextColor={t.muted}
          maxLength={200} returnKeyType="send" style={[styles.noteInput, styles.flex, { color: t.text, backgroundColor: t.soft }]} />
        <Pressable onPress={ask} accessibilityRole="button" accessibilityLabel={`Send to ${host.name}`} style={[styles.editBtn, { backgroundColor: t.accent }]}>
          <PaperPlaneRight size={18} color={t.onAccent} weight="fill" />
        </Pressable>
      </View>
    </View>
  );
}

function LearnTab({ t, sheet, server, code, sub, setSub, onQuiz, onCalm }) {
  return (
    <>
      <View style={[styles.segment, { backgroundColor: t.soft }]}>
        {[['quiz', 'Quiz with Gus', Brain], ['calm', 'Calm with Anselme', Flower]].map(([k, label, Icon]) => (
          <Pressable key={k} onPress={() => setSub(k)} accessibilityRole="tab" accessibilityState={{ selected: sub === k }}
            style={[styles.segmentItem, sub === k && { backgroundColor: t.surface }]}>
            <Icon size={18} color={sub === k ? t.accent : t.muted} weight={sub === k ? 'fill' : 'regular'} />
            <Text style={[styles.label, { color: sub === k ? t.text : t.muted }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <NpcCard t={t} server={server} host={HOSTS[sub]} />
      <Text style={[styles.small, { color: t.muted }]}>
        {sub === 'quiz'
          ? 'Everyone in town answers the same question at once. Claude writes them live, and code checks each one against our care rules. A right answer grows Intelligence.'
          : 'One minute of guided breathing, together with whoever else is in the circle. Grows Intelligence; together it counts double.'}
      </Text>
      {sub === 'quiz'
        ? <Quiz t={t} f={F} server={server} code={code} onReward={onQuiz} />
        : <Meditate t={t} f={F} server={server} code={code} name={sheet.name} onReward={onCalm} />}
    </>
  );
}

function Row({ t, Icon, title, detail, right, onPress }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={[styles.row, { backgroundColor: t.surface, borderColor: t.line }]} accessibilityRole={onPress ? 'button' : undefined}>
      <View style={[styles.tileIcon, { backgroundColor: t.soft }]}><Icon size={20} color={t.accent} weight="fill" /></View>
      <View style={styles.flex}>
        <Text style={[styles.label, { color: t.text }]}>{title}</Text>
        {!!detail && <Text style={[styles.tiny, { color: t.muted }]}>{detail}</Text>}
      </View>
      {right}
    </Pressable>
  );
}

function SettingsTab({ t, sheet, code, server, motion, onUnlink }) {
  const [remind, setRemind] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  useEffect(() => { Notifications.getAllScheduledNotificationsAsync().then((n) => setRemind(n.some((x) => x.content.data?.daily))).catch(() => {}); }, []);

  const allow = async () => (await Notifications.requestPermissionsAsync()).granted || (Linking.openSettings(), false);
  const toggleRemind = async (on) => {
    if (on) {
      if (!(await allow())) return;
      await Notifications.scheduleNotificationAsync({
        content: { title: "Today's Quest is ready", body: 'Sized to how you slept. A rest day counts too.', data: { daily: true } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 9, minute: 0 },
      });
    } else {
      await Notifications.cancelAllScheduledNotificationsAsync();
    }
    setRemind(on);
  };
  const tryNow = async () => {
    if (!(await allow())) return;
    Notifications.scheduleNotificationAsync({
      content: { title: 'Your Hero says hi', body: 'A glass of water fills your Mana. No pressure.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
    });
  };
  const body = `{ "code": "${code}", "steps": <Steps>, "sleepMinutes": <Sleep>, "restingHr": <Resting HR> }`;

  return (
    <>
      <Text style={[styles.h2, { color: t.text }]}>Your link</Text>
      <View style={[styles.codeCard, { backgroundColor: t.stage }]}>
        <Text style={[styles.small, { color: t.text }]}>Companion code</Text>
        <Text selectable style={[styles.code, { color: t.text }]}>{code}</Text>
        <Text style={[styles.tiny, styles.centerText, { color: t.muted }]}>Play in the browser: log in to the game as <Text style={{ fontFamily: F.semi, color: t.text }}>{sheet.name}</Text> with your password, and this Hero walks into town.</Text>
      </View>
      <Row t={t} Icon={LinkBreak} title="Unlink this phone" detail="Your Hero keeps everything it earned." onPress={onUnlink} />

      <Text style={[styles.h2, { color: t.text }]}>Permissions</Text>
      <Row t={t} Icon={Sneaker} title="Motion & Fitness"
        detail={motion === 'ok' ? 'On. Live steps from this iPhone.' : motion === 'denied' ? 'Off. Tap to turn it on.' : 'Not available here.'}
        onPress={motion === 'denied' ? () => Linking.openSettings() : undefined}
        right={<View style={[styles.dot, { backgroundColor: motion === 'ok' ? t.ok : t.warn }]} />} />

      <Text style={[styles.h2, { color: t.text }]}>Reminders</Text>
      <Row t={t} Icon={Bell} title="Gentle morning nudge" detail="9:00, once a day. Never more, and skipping costs nothing."
        right={<Switch value={remind} onValueChange={toggleRemind} trackColor={{ true: t.accent }} />} />
      <Pressable onPress={tryNow} accessibilityRole="button"><Text style={[styles.small, { color: t.accent }]}>Send a test reminder in 5 seconds</Text></Pressable>

      <Text style={[styles.h2, { color: t.text }]}>Apple Watch</Text>
      <Row t={t} Icon={Watch} title="Sleep, resting heart rate and Watch steps"
        detail="Your Watch saves them in Apple Health. A Shortcut sends today's totals to your Hero, so the Quest fits your night."
        onPress={() => setWatchOpen((v) => !v)} right={watchOpen ? <CaretUp size={18} color={t.muted} /> : <CaretDown size={18} color={t.muted} />} />
      {watchOpen && (
        <View style={[styles.attrCard, { backgroundColor: t.surface, borderColor: t.line }]}>
          {[
            'Open Shortcuts, then Automation, then New Automation, then Time of Day (for example 8:00), then Run Immediately.',
            'Add "Find Health Samples": Steps, start date is today. Then "Calculate Statistics": Sum.',
            'Add "Find Health Samples": Sleep, last 1 day. Then "Calculate Statistics": Sum, in minutes.',
            'Add "Find Health Samples": Resting Heart Rate, sorted by latest, limit 1.',
            'Add "Get Contents of URL" with the address and JSON body below, method POST.',
          ].map((s, i) => (
            <View key={s} style={styles.stepRow}>
              <Text style={[styles.label, { color: t.accent }]}>{i + 1}</Text>
              <Text style={[styles.small, styles.flex, { color: t.text }]}>{s}</Text>
            </View>
          ))}
          <Text selectable style={[styles.mono, { color: t.text, backgroundColor: t.soft }]}>{`${server}/api/ingest`}</Text>
          <Text selectable style={[styles.mono, { color: t.text, backgroundColor: t.soft }]}>{body}</Text>
          <Text style={[styles.tiny, { color: t.muted }]}>Press and hold to copy. Run it once by hand to check: the Quest on Train updates within seconds.</Text>
        </View>
      )}

      <View style={[styles.inline, styles.mt]}>
        <ShieldCheck size={18} color={t.muted} />
        <Text style={[styles.small, styles.flex, { color: t.muted }]}>Only daily totals and what you log leave this phone. No raw samples, no location. Nothing here is medical advice.</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  right: { justifyContent: 'flex-end', maxWidth: '55%' },
  mt: { marginTop: 8 },
  page: { padding: 20, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  name: { fontFamily: F.bold, fontSize: 28, letterSpacing: -0.4 },
  h2: { fontFamily: F.bold, fontSize: 20, marginTop: 8 },
  label: { fontFamily: F.semi, fontSize: 15 },
  body: { fontFamily: F.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  tiny: { fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: 'Menlo', fontSize: 12, lineHeight: 17, padding: 10, borderRadius: 14 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  pillText: { fontFamily: F.semi, fontSize: 13 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 24, padding: 12, marginHorizontal: 20, marginTop: 8 },
  stage: { borderRadius: 24, overflow: 'hidden' },
  bleed: { marginHorizontal: -20, marginTop: -16, borderRadius: 0, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  stageFallback: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  centerText: { textAlign: 'center' },
  stageTop: { position: 'absolute', top: 14, left: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lvlBadge: { borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  lvlText: { fontFamily: F.bold, fontSize: 14 },
  tryBar: { position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: 20, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  slotRow: { flexDirection: 'row', gap: 8 },
  slot: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: 18, paddingVertical: 10, gap: 2 },
  slotIcon: { fontSize: 24 },
  gearIconWrap: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  gearIcon: { fontSize: 30 },
  dim: { opacity: 0.45 },
  lock: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  miniTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  miniFill: { height: 6, borderRadius: 3 },
  field: { gap: 8 },
  xpTrack: { height: 12, borderRadius: 6, overflow: 'hidden' },
  xpFill: { height: 12, borderRadius: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  attr: { width: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 12, gap: 2 },
  attrShort: { fontFamily: F.bold, fontSize: 13, letterSpacing: 0.5 },
  attrValue: { fontFamily: F.bold, fontSize: 30, fontVariant: ['tabular-nums'] },
  attrCard: { borderRadius: 24, padding: 14, gap: 10 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 24, padding: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  chipText: { fontFamily: F.semi, fontSize: 13 },
  choice: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  quest: { borderRadius: 24, padding: 18, gap: 8 },
  questTitle: { fontFamily: F.bold, fontSize: 26, letterSpacing: -0.4 },
  questChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12 },
  stepsCard: { borderRadius: 24, padding: 18, gap: 6 },
  sectionHead: { gap: 2, marginTop: 8 },
  mtSmall: { marginTop: 6 },
  editBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sheetScrim: { flex: 1, backgroundColor: 'rgba(29, 27, 58, 0.3)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 40, gap: 14 },
  sheetGrip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3 },
  noteInput: { fontFamily: F.regular, fontSize: 15, borderRadius: 14, padding: 14 },
  sheetPrimary: { borderRadius: 999, paddingVertical: 16, alignItems: 'center' },
  sheetDelete: { alignSelf: 'center', paddingVertical: 6 },
  npcCard: { borderRadius: 24, padding: 16, gap: 10, borderWidth: 1 },
  npcAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  npcReply: { borderRadius: 18, padding: 12 },
  npcInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pushPad: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  pushHint: { fontFamily: F.semi, fontSize: 18, opacity: 0.9 },
  pushCount: { fontFamily: F.bold, fontSize: 140, lineHeight: 150, fontVariant: ['tabular-nums'] },
  pushDone: { position: 'absolute', bottom: 48, alignSelf: 'center', borderRadius: 999, paddingVertical: 16, paddingHorizontal: 48 },
  bigNumber: { fontFamily: F.bold, fontSize: 44, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  skeleton: { height: 44, width: 140, borderRadius: 14 },
  togetherRow: { borderWidth: 1, borderRadius: 24, padding: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 10, gap: 4 },
  tileIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 40, height: 40, borderRadius: 20 },
  gearRow: { gap: 10, paddingRight: 20 },
  gear: { width: 140, borderRadius: 24, padding: 12, gap: 6, borderWidth: 1 },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4 },
  segmentItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 24, padding: 12 },
  codeCard: { borderRadius: 24, padding: 18, gap: 4, alignItems: 'center' },
  code: { fontFamily: F.bold, fontSize: 40, letterSpacing: 8 },
  stepRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, paddingBottom: 4 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 6, gap: 2 },
  tabText: { fontSize: 12 },
  toast: { position: 'absolute', top: 8, left: 16, right: 16, borderRadius: 24, padding: 16, gap: 8,
    shadowColor: '#2b2470', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  toastTitle: { fontFamily: F.bold, fontSize: 17 },
});
