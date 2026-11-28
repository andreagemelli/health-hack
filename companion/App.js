import { useEffect, useRef, useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Pedometer } from 'expo-sensors';
import * as SecureStore from 'expo-secure-store';

const KEY = 'companion'; // { server, code, created }: remembered so the app reconnects by itself
const DEFAULT_SERVER = 'https://http-z54c94066-z1d34a311-gtw.z3bfa4a28.rustrocks.me';
const SEND_EVERY_MS = 3000; // live enough to watch the Hero walk, light on the server

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export default function App() {
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [code, setCode] = useState('');
  const [linked, setLinked] = useState(null); // { name, color, online }
  const [steps, setSteps] = useState(0);
  const [water, setWater] = useState(0);
  const [status, setStatus] = useState('');
  const sent = useRef(-1);
  const created = useRef(false); // the code was made here (phone-first), so it can be re-registered after a server restart

  const api = (path, body) =>
    fetch(`${server}/api/companion${path}`, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const post = (body) =>
    fetch(`${server}/api/ingest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, ...body }) })
      .then((r) => r.json());

  // Link with a code from the game, or (make = true) create the code here and bind the world to it later.
  const link = async (make = false, saved = { server, code, created: created.current }) => {
    setStatus('Linking…');
    try {
      let { code: c, created: mine } = saved;
      if (make) { c = (await (await api('/new', {})).json()).code; mine = true; }
      let r = await fetch(`${saved.server}/api/companion/${c}`);
      if (r.status === 404 && mine) { await api('/new', { code: c }); r = await fetch(`${saved.server}/api/companion/${c}`); }
      if (!r.ok) return setStatus('No Hero with that code is in town. Open the game and check the code.');
      const hero = await r.json();
      created.current = mine;
      setServer(saved.server);
      setCode(c);
      setLinked(hero);
      setWater(hero.mana);
      setStatus('');
      SecureStore.setItemAsync(KEY, JSON.stringify({ server: saved.server, code: c, created: mine })).catch(() => {});
    } catch {
      setStatus('Could not reach the town. Check the server address.');
    }
  };
  const unlink = () => { SecureStore.deleteItemAsync(KEY).catch(() => {}); setLinked(null); setCode(''); sent.current = -1; };

  // Remember me: reconnect to the saved Hero on launch.
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => {
      const saved = v && JSON.parse(v);
      if (saved) { setServer(saved.server); setCode(saved.code); link(false, saved); }
    }).catch(() => {});
  }, []);

  // Live steps from the iPhone's motion sensor: today's total so far, plus every step while the app is open.
  useEffect(() => {
    if (!linked) return;
    let sub;
    (async () => {
      const { granted } = await Pedometer.requestPermissionsAsync();
      if (!granted || !(await Pedometer.isAvailableAsync())) return setStatus('Motion access is off: Settings > Privacy > Motion & Fitness.');
      const base = (await Pedometer.getStepCountAsync(startOfToday(), new Date())).steps;
      setSteps(base);
      sub = Pedometer.watchStepCount((r) => setSteps(base + r.steps));
    })();
    return () => sub?.remove();
  }, [linked]);

  // Send the day total every few seconds, only when it changed.
  useEffect(() => {
    if (!linked) return;
    const id = setInterval(async () => {
      if (steps === sent.current) return;
      try {
        const r = await post({ steps });
        sent.current = steps;
        setLinked((l) => ({ ...l, online: r.live }));
      } catch { setStatus('Offline, will retry.'); }
    }, SEND_EVERY_MS);
    return () => clearInterval(id);
  }, [linked, steps]);

  const drink = async () => {
    try {
      const r = await post({ checkin: 'water' });
      setWater(r.day.water);
    } catch { setStatus('Offline, the glass did not count yet.'); }
  };

  if (!linked) {
    return (
      <SafeAreaView style={s.screen}>
        <StatusBar style="dark" />
        <Text style={s.title}>Hero Companion</Text>
        <Text style={s.muted}>Open the game, then type the Companion code shown under your Hero.</Text>
        <TextInput style={s.input} value={code} onChangeText={(t) => setCode(t.toUpperCase().slice(0, 5))}
          placeholder="CODE" autoCapitalize="characters" autoCorrect={false} maxLength={5} />
        <Pressable style={[s.button, code.length !== 5 && s.disabled]} disabled={code.length !== 5} onPress={() => link()}>
          <Text style={s.buttonText}>Link my Hero</Text>
        </Pressable>
        <Text style={s.muted}>or</Text>
        <Pressable style={s.button} onPress={() => link(true)}>
          <Text style={s.buttonText}>Create my Hero here</Text>
        </Pressable>
        <TextInput style={[s.input, s.small]} value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} />
        {!!status && <Text style={s.muted}>{status}</Text>}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="dark" />
      <View style={s.hero}>
        <View style={[s.head]} />
        <View style={[s.body, { backgroundColor: linked.color }]} />
        <View style={[s.mana, { width: 40 + Math.min(water, 10) * 8 }]} />
      </View>
      <Text style={s.title}>{linked.name}</Text>
      <Text style={s.muted}>{linked.online ? 'Walking in town right now' : 'Not in town: open the game to see your Hero move'}</Text>
      <View style={s.stats}>
        <Text style={s.stat}>👣 {steps.toLocaleString()}{'\n'}<Text style={s.muted}>steps today</Text></Text>
        <Text style={s.stat}>💧 {water}{'\n'}<Text style={s.muted}>Mana</Text></Text>
      </View>
      <Pressable style={s.button} onPress={drink}><Text style={s.buttonText}>I drank a glass of water</Text></Pressable>
      <Text style={s.muted}>Companion code <Text style={{ fontWeight: '700' }}>{code}</Text>{linked.online ? '' : '. In the game, type it under "Code from your app" and press Bind.'}</Text>
      <Pressable onPress={unlink}><Text style={s.muted}>Unlink this phone</Text></Pressable>
      <Text style={s.muted}>Only today's step total and your Check-ins leave this phone.</Text>
      {!!status && <Text style={s.muted}>{status}</Text>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffdf8', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  title: { fontSize: 26, fontWeight: '700', color: '#23324a' },
  muted: { color: '#23324a', opacity: 0.7, textAlign: 'center', fontSize: 14 },
  input: { width: '100%', borderWidth: 2, borderColor: '#e9eefc', borderRadius: 12, padding: 14, fontSize: 24, textAlign: 'center', letterSpacing: 6 },
  small: { fontSize: 12, letterSpacing: 0 },
  button: { backgroundColor: '#5b7cfa', borderRadius: 999, paddingVertical: 14, paddingHorizontal: 24 },
  disabled: { opacity: 0.4 },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 16 },
  stats: { flexDirection: 'row', gap: 40 },
  stat: { fontSize: 28, fontWeight: '700', textAlign: 'center', color: '#23324a' },
  hero: { alignItems: 'center', height: 150, justifyContent: 'flex-end' },
  head: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffe0c7' },
  body: { width: 64, height: 80, borderRadius: 32, marginTop: -6 },
  mana: { height: 10, borderRadius: 5, backgroundColor: '#6fc3ff', marginTop: 8, opacity: 0.8 },
});
