// The Hero menu on the phone. Everything the player does in real life lands here and visibly grows the Hero:
// Hero (stats + contributions), Move (steps, sports, check-ins), Quiz, Calm (meditate with others), Look (appearance + gear).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Accelerometer, Pedometer } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import {
  Barbell, Bicycle, BookOpen, Brain, Drop, Flower, ForkKnife, House, LinkBreak, Lock, Moon, PaintBrush,
  PersonSimpleRun, PersonSimpleWalk, ShieldCheck, Sneaker, SwimmingPool, Users, WifiSlash,
} from 'phosphor-react-native';
import Avatar from './Avatar';
import Quiz from './Quiz';
import Meditate from './Meditate';
import { ATTR, F, gainLabels } from './theme';

const SEND_EVERY_MS = 3000;
const SHEET_EVERY_MS = 4000;
const STEP_MILESTONE = 2500;
const TABS = [['hero', 'Hero', House], ['move', 'Move', Sneaker], ['quiz', 'Quiz', Brain], ['calm', 'Calm', Flower], ['look', 'Look', PaintBrush]];
const ICONS = {
  run: PersonSimpleRun, walk: PersonSimpleWalk, cycling: Bicycle, swim: SwimmingPool, gym: Barbell, yoga: Flower,
  water: Drop, cooking: ForkKnife, mind: BookOpen, social: Users, sleep: Moon,
};
const SPORTS = ['run', 'walk', 'cycling', 'swim', 'gym', 'yoga'];
const CHECKINS = ['water', 'cooking', 'mind', 'social', 'sleep'];
const MODEL_NAMES = { knight: 'Knight', barbarian: 'Barbarian', mage: 'Mage', rogue: 'Rogue', rogue_hooded: 'Hooded rogue' };
const SLOT_NAMES = { weapon: 'Weapon', shield: 'Shield', head: 'Head', cape: 'Cape' };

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
  const [steps, setSteps] = useState(null);
  const [motion, setMotion] = useState('pending');
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState(null); // { title, chips }
  const toastY = useRef(new Animated.Value(-120)).current;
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
    toastY.setValue(-120);
    Animated.sequence([
      Animated.spring(toastY, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 8 }),
      Animated.delay(2600),
      Animated.timing(toastY, { toValue: -120, duration: 250, useNativeDriver: true }),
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

  const log = (type, withOthers = false) => api(`/api/companion/${code}/activity`, { type, withOthers }).then(handle).catch(() => setOffline(true));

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

  const props = { t, sheet, log, api, code, server, steps, motion, celebrate, refresh, setSheet };

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>{sheet.name}</Text>
          <Text style={[styles.small, { color: t.muted }]}>Level {sheet.level} {sheet.heroClass} · code {code}</Text>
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
        {tab === 'hero' && <HeroTab {...props} onUnlink={onUnlink} />}
        {tab === 'move' && <MoveTab {...props} />}
        {tab === 'quiz' && <Quiz t={t} f={F} server={server} code={code} onReward={() => { refresh(); celebrate('Right answer', { intelligence: 1 }); }} />}
        {tab === 'calm' && <Meditate t={t} f={F} server={server} code={code} name={sheet.name}
          onReward={(msg, r) => { refresh(); if (r?.entry) celebrate(r.entry.label, r.entry.gains); }} />}
        {tab === 'look' && <LookTab {...props} />}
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

function HeroTab({ t, sheet, onUnlink }) {
  const pct = Math.round((sheet.xpInto / sheet.xpPerLevel) * 100);
  return (
    <>
      <View style={[styles.stage, { backgroundColor: t.stage }]}>
        <Avatar look={sheet} gear={sheet.gear} size={0.95} />
      </View>
      <View style={styles.field}>
        <View style={styles.between}>
          <Text style={[styles.label, { color: t.text }]}>Level {sheet.level}</Text>
          <Text style={[styles.small, { color: t.muted }]}>{sheet.xpInto} / {sheet.xpPerLevel} XP to level {sheet.level + 1}</Text>
        </View>
        <View style={[styles.xpTrack, { backgroundColor: t.soft }]}><View style={[styles.xpFill, { width: `${pct}%`, backgroundColor: t.accent }]} /></View>
      </View>

      <View style={styles.grid}>
        {Object.entries(ATTR).map(([k, a]) => (
          <View key={k} style={[styles.attr, { backgroundColor: t.surface, borderColor: t.line }]}>
            <Text style={[styles.attrShort, { color: t.accent }]}>{a.short}</Text>
            <Text style={[styles.attrValue, { color: t.text }]}>{sheet.attributes[k]}</Text>
            <Text style={[styles.tiny, { color: t.muted }]}>{a.from}</Text>
          </View>
        ))}
      </View>
      <View style={styles.between}>
        <Text style={[styles.small, { color: t.muted }]}>Mana {sheet.manaPool} / {sheet.maxMana}</Text>
        <Text style={[styles.small, { color: t.muted }]}>Cooking {sheet.cooking}</Text>
      </View>

      <Text style={[styles.h2, { color: t.text }]}>What grew your Hero</Text>
      {sheet.log.length === 0 ? (
        <Text style={[styles.body, { color: t.muted }]}>Nothing yet today. Log a walk, a glass of water or a good night's sleep in Move, and watch it land here.</Text>
      ) : sheet.log.slice(0, 8).map((e) => (
        <View key={e.at + e.type} style={[styles.logRow, { backgroundColor: t.surface, borderColor: t.line }]}>
          <View style={styles.flex}>
            <Text style={[styles.label, { color: t.text }]}>{e.label}</Text>
            <Text style={[styles.tiny, { color: t.muted }]}>{new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          </View>
          <View style={[styles.chips, styles.right]}>
            {gainLabels(e.gains).map((c) => (
              <View key={c} style={[styles.chip, { backgroundColor: t.soft }]}><Text style={[styles.chipText, { color: t.accent }]}>{c}</Text></View>
            ))}
          </View>
        </View>
      ))}

      <View style={[styles.inline, styles.mt]}>
        <ShieldCheck size={18} color={t.muted} />
        <Text style={[styles.small, styles.flex, { color: t.muted }]}>Only daily totals and what you log leave this phone. Rest days count as progress.</Text>
      </View>
      <Pressable onPress={onUnlink} style={styles.inline} accessibilityRole="button">
        <LinkBreak size={18} color={t.muted} />
        <Text style={[styles.small, { color: t.muted }]}>Unlink this phone</Text>
      </Pressable>
    </>
  );
}

function MoveTab({ t, sheet, log, steps, motion }) {
  const [together, setTogether] = useState(false);
  const left = (id) => sheet.activities.find((a) => a.id === id)?.left ?? 0;
  const grows = (id) => (sheet.activities.find((a) => a.id === id)?.grows || []).map((g) => ATTR[g]?.short ?? g[0].toUpperCase() + g.slice(1)).join(' + ');
  const label = (id) => sheet.activities.find((a) => a.id === id)?.label ?? id;
  const toNext = steps === null ? null : STEP_MILESTONE - (steps % STEP_MILESTONE);

  const Tile = ({ id, wide }) => {
    const Icon = ICONS[id];
    const done = left(id) === 0;
    return (
      <Pressable onPress={() => log(id, together)} accessibilityRole="button" accessibilityLabel={label(id)}
        style={({ pressed }) => [styles.tile, wide && styles.tileWide, { backgroundColor: t.surface, borderColor: t.line, opacity: done ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <View style={[styles.tileIcon, { backgroundColor: t.soft }]}><Icon size={24} color={t.accent} weight="fill" /></View>
        <Text style={[styles.label, { color: t.text }]} numberOfLines={1}>{label(id)}</Text>
        <Text style={[styles.tiny, { color: t.muted }]}>{done ? 'Counted today' : `Grows ${grows(id)}`}</Text>
      </Pressable>
    );
  };

  return (
    <>
      <View style={[styles.stepsCard, { backgroundColor: t.stage }]}>
        <View style={styles.inline}>
          <Sneaker size={20} color={t.text} weight="fill" />
          <Text style={[styles.label, { color: t.text }]}>Steps today, live</Text>
        </View>
        {motion === 'ok' && steps !== null ? (
          <>
            <Text style={[styles.bigNumber, { color: t.text }]}>{steps.toLocaleString()}</Text>
            <Text style={[styles.small, { color: t.text }]}>{toNext.toLocaleString()} more steps grow Dexterity and Constitution</Text>
          </>
        ) : motion === 'pending' ? (
          <View style={[styles.skeleton, { backgroundColor: t.line }]} />
        ) : (
          <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button">
            <Text style={[styles.small, { color: t.warn }]}>{motion === 'denied' ? 'Motion access is off. Tap to turn on Motion & Fitness.' : 'Step counting is not available on this device.'}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.between}>
        <Text style={[styles.h2, { color: t.text }]}>Log a sport</Text>
        <View style={styles.inline}>
          <Users size={18} color={t.muted} />
          <Text style={[styles.small, { color: t.muted }]}>With friends</Text>
          <Switch value={together} onValueChange={setTogether} trackColor={{ true: t.accent }} />
        </View>
      </View>
      <View style={styles.tiles}>{SPORTS.map((id) => <Tile key={id} id={id} />)}</View>
      {together && <Text style={[styles.small, { color: t.muted }]}>Doing it together also grows Charisma.</Text>}

      <Text style={[styles.h2, { color: t.text }]}>Everyday check-ins</Text>
      <View style={styles.tiles}>{CHECKINS.map((id) => <Tile key={id} id={id} />)}</View>
      <Text style={[styles.small, { color: t.muted }]}>Each kind counts a few times a day. Consistency beats volume, and a rest day is a good day.</Text>
    </>
  );
}

function LookTab({ t, sheet, api, code, setSheet }) {
  const set = (patch) => {
    setSheet((s) => ({ ...s, ...patch }));
    Haptics.selectionAsync().catch(() => {});
    api(`/api/companion/${code}/look`, patch).then(setSheet).catch(() => {});
  };
  const equip = (slot, id) => {
    setSheet((s) => ({ ...s, loadout: { ...s.loadout, [slot]: id } }));
    api(`/api/companion/${code}/equip`, { slot, id }).then((r) => r.error || setSheet(r)).catch(() => {});
  };
  const Swatches = ({ title, values, current, field }) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.text }]}>{title}</Text>
      <View style={styles.swatches}>
        {values.map((c) => (
          <Pressable key={c} onPress={() => set({ [field]: c })} accessibilityLabel={`${title} ${c}`}
            style={[styles.swatch, { backgroundColor: c, borderColor: current === c ? t.accent : t.line, borderWidth: current === c ? 3 : 1 }]} />
        ))}
      </View>
    </View>
  );

  const Chips = ({ title, values, current, field }) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.text }]}>{title}</Text>
      <View style={styles.chips}>
        {values.map((v) => (
          <Pressable key={v} onPress={() => set({ [field]: v })} style={[styles.choice, { backgroundColor: current === v ? t.accent : t.soft }]}>
            <Text style={[styles.chipText, { color: current === v ? t.onAccent : t.text }]}>{v[0].toUpperCase() + v.slice(1)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <>
      <View style={[styles.stage, styles.stageSmall, { backgroundColor: t.stage }]}>
        <Avatar look={sheet} gear={sheet.gear} size={0.8} />
      </View>
      <Text style={[styles.small, styles.center, { color: t.muted }]}>Changes show on your Hero in town right away.</Text>

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.text }]}>Hero in town</Text>
        <View style={styles.chips}>
          {(sheet.look.models || []).map((m) => (
            <Pressable key={m} onPress={() => set({ model: m })} style={[styles.choice, { backgroundColor: sheet.model === m ? t.accent : t.soft }]}>
              <Text style={[styles.chipText, { color: sheet.model === m ? t.onAccent : t.text }]}>{MODEL_NAMES[m] || m}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Swatches title="Skin" values={sheet.look.skins} current={sheet.skin} field="skin" />
      <View style={styles.field}>
        <Text style={[styles.label, { color: t.text }]}>Hair style</Text>
        <View style={styles.chips}>
          {sheet.look.hairStyles.map((h) => (
            <Pressable key={h} onPress={() => set({ hairStyle: h })} style={[styles.choice, { backgroundColor: sheet.hairStyle === h ? t.accent : t.soft }]}>
              <Text style={[styles.chipText, { color: sheet.hairStyle === h ? t.onAccent : t.text }]}>{h[0].toUpperCase() + h.slice(1)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Swatches title="Hair colour" values={sheet.look.hairs} current={sheet.hair} field="hair" />
      <Swatches title="Eyes" values={sheet.look.eyes} current={sheet.eyes} field="eyes" />
      <Chips title="Glasses" values={sheet.look.glasses} current={sheet.glasses} field="glasses" />
      <Chips title="Beard" values={sheet.look.beards} current={sheet.beard} field="beard" />
      <Swatches title="Tunic" values={sheet.look.tunics} current={sheet.color} field="color" />
      <Swatches title="Boots" values={sheet.look.boots} current={sheet.boots} field="boots" />

      <Text style={[styles.h2, { color: t.text }]}>Gear, earned in real life</Text>
      {Object.entries(SLOT_NAMES).map(([slot, name]) => (
        <View key={slot} style={styles.field}>
          <Text style={[styles.label, { color: t.text }]}>{name}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gearRow}>
            {slot === 'head' && (
              <Pressable onPress={() => equip(slot, '')} style={[styles.gear, { backgroundColor: t.surface, borderColor: !sheet.loadout[slot] ? t.accent : t.line }]}>
                <Text style={[styles.label, { color: t.text }]}>None</Text>
              </Pressable>
            )}
            {sheet.gear.filter((g) => g.slot === slot).map((g) => {
              const on = sheet.loadout[slot] === g.id;
              return (
                <Pressable key={g.id} disabled={!g.unlocked} onPress={() => equip(slot, g.id)} accessibilityLabel={g.name}
                  style={[styles.gear, { backgroundColor: t.surface, borderColor: on ? t.accent : t.line, borderWidth: on ? 3 : 1, opacity: g.unlocked ? 1 : 0.6 }]}>
                  <View style={[styles.gearSwatch, { backgroundColor: g.color }]}>{!g.unlocked && <Lock size={14} color="#fff" weight="fill" />}</View>
                  <Text style={[styles.label, { color: t.text }]} numberOfLines={1}>{g.name}</Text>
                  <Text style={[styles.tiny, { color: g.unlocked ? t.muted : t.warn }]}>{g.unlocked ? g.rarity : `${g.label} (${g.have}/${g.need})`}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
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
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  pillText: { fontFamily: F.semi, fontSize: 13 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 24, padding: 12, marginHorizontal: 20, marginTop: 8 },
  stage: { borderRadius: 24, alignItems: 'center', paddingTop: 16, paddingBottom: 8 },
  stageSmall: { paddingTop: 10, paddingBottom: 0 },
  field: { gap: 8 },
  xpTrack: { height: 12, borderRadius: 6, overflow: 'hidden' },
  xpFill: { height: 12, borderRadius: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  attr: { width: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 12, gap: 2 },
  attrShort: { fontFamily: F.bold, fontSize: 13, letterSpacing: 0.5 },
  attrValue: { fontFamily: F.bold, fontSize: 30, fontVariant: ['tabular-nums'] },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 24, padding: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  chipText: { fontFamily: F.semi, fontSize: 13 },
  choice: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  stepsCard: { borderRadius: 24, padding: 18, gap: 6 },
  bigNumber: { fontFamily: F.bold, fontSize: 44, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  skeleton: { height: 44, width: 140, borderRadius: 14 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 24, padding: 12, gap: 6 },
  tileWide: { width: '48%' },
  tileIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 40, height: 40, borderRadius: 20 },
  gearRow: { gap: 10, paddingRight: 20 },
  gear: { width: 130, borderRadius: 24, padding: 12, gap: 6, borderWidth: 1 },
  gearSwatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, paddingBottom: 4 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 6, gap: 2 },
  tabText: { fontSize: 12 },
  toast: { position: 'absolute', top: 8, left: 16, right: 16, borderRadius: 24, padding: 16, gap: 8,
    shadowColor: '#2b2470', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  toastTitle: { fontFamily: F.bold, fontSize: 17 },
});
