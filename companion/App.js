import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView,
  StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { useFonts, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import HeroHome, { HeroStage } from './HeroHome';
import { F, THEMES } from './theme';
import {
  ArrowRight, Gear, Warning,
} from 'phosphor-react-native';

const DEFAULT_SERVER = 'https://http-z54c94066-z1d34a311-gtw.z3bfa4a28.rustrocks.me';
const STORE_KEY = 'companion-link';




export default function App() {
  const scheme = useColorScheme();
  const t = THEMES[scheme === 'dark' ? 'dark' : 'light'];
  const [fontsLoaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [code, setCode] = useState('');
  const [hero, setHero] = useState(null); // { name, color, mana, online }
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [found, setFound] = useState(null); // { code, sheet, mine }: a Hero we found, shown in 3D before linking

  const created = useRef(false); // code was made here (phone-first), so it can be re-registered after a server restart

  const newCode = (s, c) =>
    fetch(`${s}/api/companion/new`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c ? { code: c } : {}) });

  // Link with a code from the game, or (make = true) create the code here and bind the world to it later.
  const link = useCallback(async (c = code, s = server, make = false, mine = created.current, preview = false) => {
    setLinking(true);
    setError('');
    try {
      if (make) { c = (await (await newCode(s)).json()).code; mine = true; }
      let r = await fetch(`${s}/api/companion/${c}`);
      if (r.status === 404 && mine) { await newCode(s, c); r = await fetch(`${s}/api/companion/${c}`); }
      if (!r.ok) throw new Error('missing');
      setCode(c);
      if (preview) return setFound({ code: c, sheet: await r.json(), mine });
      enter(c, s, mine, await r.json());
    } catch (e) {
      setError(e.message === 'missing'
        ? 'No Hero with that code is in town. Open the game and check the code under your Hero.'
        : 'Could not reach the town. Check your connection or the server address.');
    } finally {
      setLinking(false);
    }
  }, [code, server]);

  const enter = (c, s, mine, sheet) => {
    created.current = mine;
    setFound(null);
    setHero(sheet);
    SecureStore.setItemAsync(STORE_KEY, JSON.stringify({ code: c, server: s, created: mine })).catch(() => {});
  };

  // Same account as the game: the server hands back the code of that account's Hero.
  const signIn = async (username, password) => {
    setLinking(true);
    setError('');
    try {
      const r = await fetch(`${server}/api/companion/signin`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const body = await r.json();
      if (!r.ok) { setError(body.error || 'Could not sign in.'); return setLinking(false); }
      await link(body.code, server, false, false, true);
    } catch {
      setError('Could not reach the town. Check your connection or the server address.');
      setLinking(false);
    }
  };

  // "Create my Hero" makes a real game account: the same name and password then log in on the game website.
  const createHero = async (username, password) => {
    setLinking(true);
    setError('');
    try {
      const r = await fetch(`${server}/api/companion/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const body = await r.json();
      if (!r.ok) { setError(body.error || 'Could not create your Hero.'); return setLinking(false); }
      await link(body.code, server, false, false, false);
    } catch {
      setError('Could not reach the town. Check your connection or the server address.');
      setLinking(false);
    }
  };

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
        ? <HeroHome t={t} scheme={scheme} initial={hero} code={code} server={server} onUnlink={unlink} />
        : found
          ? <FoundScreen t={t} found={found} server={server} onYes={() => enter(found.code, server, found.mine, found.sheet)} onNo={() => { setFound(null); setCode(''); }} />
          : <LinkScreen t={t} code={code} setCode={setCode} server={server} setServer={setServer} onSignIn={signIn}
              linking={linking} error={error} onLink={() => link(code, server, false, created.current, true)} onCreate={createHero} />}
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

function LinkScreen({ t, code, setCode, server, setServer, linking, error, onLink, onCreate, onSignIn }) {
  const input = useRef(null);
  const [mode, setMode] = useState('account'); // account | code | create
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [showServer, setShowServer] = useState(false);
  const ready = mode === 'code' ? code.length === 5 && !linking : user.trim().length >= 2 && pass.length >= 4 && !linking;
  const go = () => ready && (mode === 'code' ? onLink() : mode === 'create' ? onCreate(user.trim(), pass) : onSignIn(user.trim(), pass));
  return (
    <ScrollView contentContainerStyle={[styles.page, styles.full]} keyboardShouldPersistTaps="handled">
      <View style={[styles.hero, { backgroundColor: t.stage }]}>
        <Text style={[styles.kicker, { color: t.accent }]}>LUMIÈRE COMPANION</Text>
        <Text style={[styles.display, { color: t.text }]}>Bring your Hero along.</Text>
        <Text style={[styles.body, { color: t.text }]}>Link the Hero you play online. Everything you do in real life grows it, in town and here.</Text>
      </View>

      <View style={[styles.segment, { backgroundColor: t.soft }]}>
        {[['account', 'Log in'], ['code', 'Code'], ['create', 'New Hero']].map(([k, label]) => (
          <Pressable key={k} onPress={() => setMode(k)} accessibilityRole="tab" accessibilityState={{ selected: mode === k }}
            style={[styles.segmentItem, mode === k && { backgroundColor: t.surface }]}>
            <Text style={[styles.label, { color: mode === k ? t.text : t.muted }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {mode !== 'code' ? (
        <View style={styles.field}>
          <Text style={[styles.small, { color: t.muted }]}>{mode === 'create'
            ? 'Pick a Hero name and a password. Use the same two to play in the game on any browser.'
            : 'The same name and password you use in the game.'}</Text>
          <TextInput value={user} onChangeText={setUser} placeholder="Hero name" placeholderTextColor={t.muted} autoCapitalize="none" autoCorrect={false}
            textContentType="username" style={[styles.textInput, { color: t.text, backgroundColor: t.surface, borderColor: t.line }]} />
          <TextInput value={pass} onChangeText={setPass} placeholder={mode === 'create' ? 'Password (4+ characters)' : 'Password'} placeholderTextColor={t.muted} secureTextEntry
            textContentType={mode === 'create' ? 'newPassword' : 'password'} onSubmitEditing={go} style={[styles.textInput, { color: t.text, backgroundColor: t.surface, borderColor: t.line }]} />
        </View>
      ) : (
        <View style={styles.field}>
          <Text style={[styles.small, { color: t.muted }]}>Shown in the game, on your Hero plate (top left).</Text>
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
            onSubmitEditing={go} style={styles.hiddenInput} caretHidden
          />
        </View>
      )}
      {!!error && (
        <View style={styles.inline}>
          <Warning size={18} color={t.warn} weight="bold" />
          <Text style={[styles.small, styles.flex, { color: t.warn }]}>{error}</Text>
        </View>
      )}

      <PrimaryButton t={t} disabled={!ready} onPress={go}
        label={linking ? 'One moment' : mode === 'create' ? 'Create my Hero' : 'Find my Hero'}
        icon={linking ? <ActivityIndicator color={t.onAccent} /> : <ArrowRight size={20} color={t.onAccent} weight="bold" />} />


      <Pressable onPress={() => setShowServer((v) => !v)} style={styles.inline} accessibilityRole="button">
        <Gear size={18} color={t.muted} />
        <Text style={[styles.small, { color: t.muted }]}>{showServer ? 'Hide server address' : 'Server address'}</Text>
      </Pressable>
      {showServer && (
        <TextInput value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false}
          style={[styles.textInput, { color: t.text, backgroundColor: t.surface, borderColor: t.line }]} />
      )}
    </ScrollView>
  );
}

// "Is this you?": the Hero we found, in 3D, before the phone links to it.
function FoundScreen({ t, found, server, onYes, onNo }) {
  const s = found.sheet;
  return (
    <ScrollView contentContainerStyle={[styles.page, styles.full]}>
      <Text style={[styles.kicker, { color: t.accent }]}>WE FOUND YOUR HERO</Text>
      <HeroStage t={t} server={server} code={found.code} height={400} />
      <View style={styles.center}>
        <Text style={[styles.title, { color: t.text }]}>{s.name}</Text>
        <Text style={[styles.body, { color: t.muted }]}>Level {s.level} · {s.online ? 'in town right now' : 'resting at the inn'}</Text>
      </View>
      <PrimaryButton t={t} onPress={onYes} label="That's me, link this Hero" icon={<ArrowRight size={20} color={t.onAccent} weight="bold" />} />
      <Pressable onPress={onNo} style={[styles.secondary, { borderColor: t.line }]} accessibilityRole="button">
        <Text style={[styles.secondaryText, { color: t.text }]}>Not my Hero</Text>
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
  center: { alignItems: 'center', gap: 4 },
  page: { padding: 24, paddingTop: 32, gap: 20 },
  full: { flexGrow: 1, justifyContent: 'center' },
  hero: { borderRadius: 24, padding: 22, gap: 10 },
  kicker: { fontFamily: F.bold, fontSize: 13, letterSpacing: 1.5 },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4 },
  segmentItem: { flex: 1, alignItems: 'center', borderRadius: 999, paddingVertical: 10 },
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
