import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, Linking, Pressable, ScrollView,
  StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Pedometer } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import { useFonts, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import {
  ArrowRight, Drop, Footprints, Gear, LinkBreak, PersonSimpleWalk, ShieldCheck, Warning, WifiSlash,
} from 'phosphor-react-native';

const DEFAULT_SERVER = 'https://http-z54c94066-z1d34a311-gtw.z3bfa4a28.rustrocks.me';
const SEND_EVERY_MS = 3000; // live enough to watch the Hero walk, light on the server
const MANA_SLOTS = 8;
const STORE_KEY = 'companion-link';

// Tokens. One accent (cobalt) for actions and Mana; one radius rule: buttons pill, surfaces 20, inputs 14.
const THEMES = {
  light: { bg: '#f4f6fb', surface: '#ffffff', line: '#e2e7f2', text: '#111a33', muted: '#56607a', accent: '#2f55e4', onAccent: '#ffffff', soft: '#e6ecff', ok: '#1f8a5b', warn: '#b4561f' },
  dark: { bg: '#0c1020', surface: '#151b31', line: '#262e4a', text: '#eef1fb', muted: '#a3abc4', accent: '#8ea2ff', onAccent: '#0b1024', soft: '#1e2747', ok: '#5fd39b', warn: '#f0a36d' },
};
const F = { regular: 'Outfit_400Regular', medium: 'Outfit_500Medium', semi: 'Outfit_600SemiBold', bold: 'Outfit_700Bold' };

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const readableOn = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#111a33' : '#ffffff';
};

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

export default function App() {
  const scheme = useColorScheme();
  const t = THEMES[scheme === 'dark' ? 'dark' : 'light'];
  const [fontsLoaded] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold });
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [code, setCode] = useState('');
  const [hero, setHero] = useState(null); // { name, color, mana, online }
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);

  const created = useRef(false); // code was made here (phone-first), so it can be re-registered after a server restart

  const newCode = (s, c) =>
    fetch(`${s}/api/companion/new`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c ? { code: c } : {}) });

  // Link with a code from the game, or (make = true) create the code here and bind the world to it later.
  const link = useCallback(async (c = code, s = server, make = false, mine = created.current) => {
    setLinking(true);
    setError('');
    try {
      if (make) { c = (await (await newCode(s)).json()).code; mine = true; }
      let r = await fetch(`${s}/api/companion/${c}`);
      if (r.status === 404 && mine) { await newCode(s, c); r = await fetch(`${s}/api/companion/${c}`); }
      if (!r.ok) throw new Error('missing');
      created.current = mine;
      setCode(c);
      setHero(await r.json());
      SecureStore.setItemAsync(STORE_KEY, JSON.stringify({ code: c, server: s, created: mine })).catch(() => {});
    } catch (e) {
      setError(e.message === 'missing'
        ? 'No Hero with that code is in town. Open the game and check the code under your Hero.'
        : 'Could not reach the town. Check your connection or the server address.');
    } finally {
      setLinking(false);
    }
  }, [code, server]);

  // Re-link automatically when the app reopens with a saved code.
  useEffect(() => {
    SecureStore.getItemAsync(STORE_KEY).then((raw) => {
      const saved = raw && JSON.parse(raw);
      if (saved?.code) {
        setCode(saved.code);
        setServer(saved.server || DEFAULT_SERVER);
        link(saved.code, saved.server || DEFAULT_SERVER, false, !!saved.created);
      }
    }).catch(() => {}).finally(() => setRestored(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unlink = () => {
    SecureStore.deleteItemAsync(STORE_KEY).catch(() => {});
    setHero(null);
    setCode('');
    created.current = false;
  };

  if (!fontsLoaded || !restored) {
    return <View style={[styles.fill, { backgroundColor: t.bg }]} />;
  }

  return (
    <SafeAreaProvider>
    <SafeAreaView style={[styles.fill, { backgroundColor: t.bg }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {hero
        ? <HeroScreen t={t} hero={hero} setHero={setHero} code={code} server={server} onUnlink={unlink} />
        : <LinkScreen t={t} code={code} setCode={setCode} server={server} setServer={setServer}
            linking={linking} error={error} onLink={() => link()} onCreate={() => link(code, server, true)} />}
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

function LinkScreen({ t, code, setCode, server, setServer, linking, error, onLink, onCreate }) {
  const input = useRef(null);
  const [showServer, setShowServer] = useState(false);
  const ready = code.length === 5 && !linking;
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={[styles.display, { color: t.text }]}>Bring your Hero along.</Text>
      <Text style={[styles.body, { color: t.muted }]}>Type the 5-letter code shown under your Hero in the game.</Text>

      <View style={styles.field}>
        <Text style={[styles.label, { color: t.text }]}>Companion code</Text>
        <Pressable onPress={() => input.current?.focus()} style={styles.codeRow} accessibilityLabel="Companion code">
          {Array.from({ length: 5 }, (_, i) => {
            const active = i === Math.min(code.length, 4);
            return (
              <View key={i} style={[styles.codeBox, { backgroundColor: t.surface, borderColor: active ? t.accent : t.line }]}>
                <Text style={[styles.codeChar, { color: t.text }]}>{code[i] || ''}</Text>
              </View>
            );
          })}
        </Pressable>
        <TextInput
          ref={input} value={code} autoFocus maxLength={5} autoCapitalize="characters" autoCorrect={false}
          onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
          onSubmitEditing={() => ready && onLink()} style={styles.hiddenInput} caretHidden
        />
        {!!error && (
          <View style={styles.inline}>
            <Warning size={18} color={t.warn} weight="bold" />
            <Text style={[styles.small, styles.flex, { color: t.warn }]}>{error}</Text>
          </View>
        )}
      </View>

      <PrimaryButton t={t} disabled={!ready} onPress={onLink}
        label={linking ? 'Linking' : 'Link Hero'}
        icon={linking ? <ActivityIndicator color={t.onAccent} /> : <ArrowRight size={20} color={t.onAccent} weight="bold" />} />

      <Pressable onPress={onCreate} disabled={linking} style={[styles.secondary, { borderColor: t.line }]} accessibilityRole="button">
        <Text style={[styles.secondaryText, { color: t.text }]}>No game open? Create my Hero here</Text>
      </Pressable>

      <Pressable onPress={() => setShowServer((v) => !v)} style={styles.inline} accessibilityRole="button">
        <Gear size={18} color={t.muted} />
        <Text style={[styles.small, { color: t.muted }]}>{showServer ? 'Hide server address' : 'Server address'}</Text>
      </Pressable>
      {showServer && (
        <View style={styles.field}>
          <Text style={[styles.label, { color: t.text }]}>Server</Text>
          <TextInput value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false}
            style={[styles.textInput, { color: t.text, backgroundColor: t.surface, borderColor: t.line }]} />
        </View>
      )}
    </ScrollView>
  );
}

function HeroScreen({ t, hero, setHero, code, server, onUnlink }) {
  const reduce = useReduceMotion();
  const [steps, setSteps] = useState(null); // null while the first count loads
  const [motion, setMotion] = useState('pending'); // pending | ok | denied | unavailable
  const [offline, setOffline] = useState(false);
  const [gain, setGain] = useState(0);
  const sent = useRef(-1);
  const bob = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  const post = useCallback((body) =>
    fetch(`${server}/api/ingest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, ...body }) })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }), [code, server]);

  // Live steps from the iPhone's motion sensor: today's total so far, plus every step while the app is open.
  useEffect(() => {
    let sub;
    (async () => {
      const { granted } = await Pedometer.requestPermissionsAsync();
      if (!granted) return setMotion('denied');
      if (!(await Pedometer.isAvailableAsync())) return setMotion('unavailable');
      const base = (await Pedometer.getStepCountAsync(startOfToday(), new Date())).steps;
      setSteps(base);
      setMotion('ok');
      sub = Pedometer.watchStepCount((r) => setSteps(base + r.steps));
    })().catch(() => setMotion('unavailable'));
    return () => sub?.remove();
  }, []);

  // Send the day total every few seconds, only when it changed. The new steps also animate the Hero.
  useEffect(() => {
    if (steps === null) return;
    const id = setInterval(async () => {
      if (steps === sent.current) return;
      try {
        const r = await post({ steps });
        if (sent.current >= 0 && steps > sent.current) celebrate(steps - sent.current);
        sent.current = steps;
        setOffline(false);
        setHero((h) => ({ ...h, online: r.live }));
      } catch { setOffline(true); }
    }, SEND_EVERY_MS);
    return () => clearInterval(id);
  }, [steps, post]); // eslint-disable-line react-hooks/exhaustive-deps

  // Feedback: the Hero hops and "+N steps" floats up when new steps reach the town.
  const celebrate = (n) => {
    setGain(n);
    if (reduce) return;
    bob.setValue(0);
    rise.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(bob, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 12 }),
        Animated.spring(bob, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 8 }),
      ]),
      Animated.timing(rise, { toValue: 1, duration: 1400, useNativeDriver: true }),
    ]).start();
  };

  const drink = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      const r = await post({ checkin: 'water' });
      setOffline(false);
      setHero((h) => ({ ...h, mana: r.day.water, online: r.live }));
      if (!reduce) {
        pop.setValue(0.6);
        Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 14 }).start();
      }
    } catch { setOffline(true); }
  };

  const iconColor = readableOn(hero.color);
  const hop = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  const floatY = rise.interpolate({ inputRange: [0, 1], outputRange: [0, -46] });
  const floatOpacity = rise.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 1, 1, 0] });
  const filled = Math.min(hero.mana ?? 0, MANA_SLOTS);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, styles.flex, { color: t.text }]} numberOfLines={1}>{hero.name}</Text>
        <View style={[styles.pill, { backgroundColor: t.soft }]}>
          {hero.online && <View style={[styles.liveDot, { backgroundColor: t.ok }]} />}
          <Text style={[styles.pillText, { color: t.text }]}>{hero.online ? 'In town' : 'Not in town'}</Text>
        </View>
      </View>

      {offline && (
        <View style={[styles.banner, { backgroundColor: t.surface, borderColor: t.line }]}>
          <WifiSlash size={18} color={t.warn} />
          <Text style={[styles.small, styles.flex, { color: t.text }]}>Offline. Your steps are counted and will sync when you're back.</Text>
        </View>
      )}

      <View style={styles.stage}>
        <Animated.View style={[styles.avatar, { backgroundColor: hero.color, transform: [{ translateY: hop }] }]}>
          <PersonSimpleWalk size={96} color={iconColor} weight="fill" />
        </Animated.View>
        <View style={[styles.shadow, { backgroundColor: t.line }]} />
        <Animated.Text style={[styles.gain, { color: t.accent, opacity: floatOpacity, transform: [{ translateY: floatY }] }]}>
          +{gain.toLocaleString()} steps
        </Animated.Text>
      </View>
      <Text style={[styles.small, styles.center, { color: t.muted }]}>
        {hero.online ? 'Walk and your Hero walks with you in town.' : `Open the game and type ${code} under "Code from your app", then press Bind.`}
      </Text>

      <View style={[styles.stats, { borderColor: t.line }]}>
        <View style={styles.stat}>
          <View style={styles.inline}>
            <Footprints size={18} color={t.muted} />
            <Text style={[styles.label, { color: t.muted }]}>Steps today</Text>
          </View>
          {motion === 'ok' && steps !== null
            ? <Text style={[styles.number, { color: t.text }]}>{steps.toLocaleString()}</Text>
            : motion === 'pending'
              ? <View style={[styles.skeleton, { backgroundColor: t.line }]} />
              : <Text style={[styles.small, { color: t.warn }]}>{motion === 'denied' ? 'Motion access is off' : 'Step counting unavailable'}</Text>}
        </View>
        <View style={[styles.divider, { backgroundColor: t.line }]} />
        <View style={styles.stat}>
          <View style={styles.inline}>
            <Drop size={18} color={t.muted} />
            <Text style={[styles.label, { color: t.muted }]}>Mana</Text>
          </View>
          <Animated.View style={[styles.drops, { transform: [{ scale: pop }] }]}>
            {Array.from({ length: MANA_SLOTS }, (_, i) => (
              <Drop key={i} size={18} color={i < filled ? t.accent : t.line} weight={i < filled ? 'fill' : 'regular'} />
            ))}
          </Animated.View>
        </View>
      </View>

      {motion === 'denied' && (
        <Pressable onPress={() => Linking.openSettings()} style={[styles.secondary, { borderColor: t.line }]} accessibilityRole="button">
          <Text style={[styles.secondaryText, { color: t.text }]}>Turn on Motion & Fitness</Text>
        </Pressable>
      )}

      <PrimaryButton t={t} onPress={drink} label="Log a glass of water" icon={<Drop size={20} color={t.onAccent} weight="fill" />} />

      <View style={styles.inline}>
        <ShieldCheck size={18} color={t.muted} />
        <Text style={[styles.small, styles.flex, { color: t.muted }]}>Only today's step total and your Check-ins leave this phone.</Text>
      </View>
      <Pressable onPress={onUnlink} style={styles.inline} accessibilityRole="button">
        <LinkBreak size={18} color={t.muted} />
        <Text style={[styles.small, { color: t.muted }]}>Unlink code {code}</Text>
      </Pressable>
    </ScrollView>
  );
}

function PrimaryButton({ t, label, icon, onPress, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [styles.primary, { backgroundColor: t.accent, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <Text style={[styles.primaryText, { color: t.onAccent }]}>{label}</Text>
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  page: { padding: 24, paddingTop: 32, gap: 20 },
  display: { fontFamily: F.bold, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  title: { fontFamily: F.semi, fontSize: 28, letterSpacing: -0.5 },
  body: { fontFamily: F.regular, fontSize: 17, lineHeight: 24, maxWidth: 340 },
  label: { fontFamily: F.medium, fontSize: 15 },
  small: { fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  field: { gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeRow: { flexDirection: 'row', gap: 10 },
  codeBox: { flex: 1, aspectRatio: 0.82, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  codeChar: { fontFamily: F.semi, fontSize: 30 },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  textInput: { fontFamily: F.regular, fontSize: 15, borderWidth: 2, borderRadius: 14, padding: 14 },
  primary: { borderRadius: 999, paddingVertical: 17, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primaryText: { fontFamily: F.semi, fontSize: 17 },
  secondary: { borderRadius: 999, borderWidth: 2, paddingVertical: 14, alignItems: 'center' },
  secondaryText: { fontFamily: F.medium, fontSize: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  pillText: { fontFamily: F.medium, fontSize: 13 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 20, padding: 14 },
  stage: { alignItems: 'center', justifyContent: 'flex-end', height: 250, paddingTop: 40 },
  avatar: { width: 168, height: 168, borderRadius: 84, alignItems: 'center', justifyContent: 'center' },
  shadow: { width: 110, height: 12, borderRadius: 6, marginTop: 14, opacity: 0.8 },
  gain: { position: 'absolute', top: 6, fontFamily: F.bold, fontSize: 20 },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 18 },
  stat: { flex: 1, gap: 10 },
  divider: { width: 1, marginHorizontal: 16 },
  number: { fontFamily: F.bold, fontSize: 36, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  skeleton: { height: 36, width: 110, borderRadius: 14 },
  drops: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignSelf: 'flex-start' },
});
