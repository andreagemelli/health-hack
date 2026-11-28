// Père Anselme's breath circle at Notre-Dame: one minute of guided breathing, together with whoever else is in the circle.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Leaf, UsersThree } from 'phosphor-react-native';

const PHASES = [['Breathe in', 4000], ['Hold', 2000], ['Breathe out', 6000]]; // longer out-breath to settle
const POLL_MS = 2000;

export default function Meditate({ t, f, server, code, name, onReward }) {
  const [state, setState] = useState('idle'); // idle | breathing | done
  const [status, setStatus] = useState(null);
  const [phase, setPhase] = useState(0);
  const [result, setResult] = useState('');
  const [reduce, setReduce] = useState(false);
  const scale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduce); }, []);

  const api = (path, body) => fetch(`${server}/api/meditate/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, name, ...body }),
  }).then((r) => r.json());

  // Who is in the circle, refreshed while breathing (and while idle, to invite you in).
  useEffect(() => {
    let alive = true;
    const tick = () => fetch(`${server}/api/meditate/status?code=${code}`).then((r) => r.json())
      .then((s) => alive && setStatus(s)).catch(() => {});
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => { alive = false; clearInterval(id); };
  }, [server, code]);

  // The breathing guide: the circle grows on the in-breath and shrinks on the out-breath.
  useEffect(() => {
    if (state !== 'breathing') return;
    const [, ms] = PHASES[phase];
    const target = phase === 0 ? 1 : phase === 1 ? 1 : 0.6;
    if (!reduce) Animated.timing(scale, { toValue: target, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    const id = setTimeout(() => setPhase((p) => (p + 1) % PHASES.length), ms);
    return () => clearTimeout(id);
  }, [state, phase, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = async () => {
    setResult('');
    setPhase(0);
    setState('breathing');
    await api('start').catch(() => {});
  };

  const end = async () => {
    const r = await api('finish').catch(() => null);
    setState('done');
    scale.setValue(0.6);
    if (r?.counted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const msg = r.withOthers ? 'Calm shared. Intelligence, Charisma and Écus grow.' : 'Calm found. Intelligence grows.';
      setResult(msg);
      onReward?.(msg, r);
    } else {
      setResult('A minute of breathing makes it count. Any calm is still good for you.');
    }
  };

  const elapsed = status?.meditating ? Math.floor(status.elapsedMs / 1000) : 0;
  const ready = status?.meditating && status.elapsedMs >= status.minMs;
  const others = status?.others ?? [];

  return (
    <View style={styles.wrap}>
      <View style={styles.inline}>
        <UsersThree size={18} color={t.muted} />
        <Text style={[styles.small, { color: t.muted, fontFamily: f.medium }]}>
          {others.length === 0 ? 'No one else in the circle yet' : `With ${others.slice(0, 3).join(', ')}${others.length > 3 ? ` and ${others.length - 3} more` : ''}`}
        </Text>
      </View>

      <View style={styles.stage}>
        <Animated.View style={[styles.circle, { backgroundColor: t.soft, borderColor: t.accent, transform: [{ scale }] }]}>
          <Leaf size={56} color={t.accent} weight="fill" />
        </Animated.View>
      </View>

      <Text style={[styles.cue, { color: t.text, fontFamily: f.semi }]}>
        {state === 'breathing' ? PHASES[phase][0] : state === 'done' ? 'Nicely done' : 'Sit with Père Anselme'}
      </Text>
      <Text style={[styles.small, styles.center, { color: t.muted, fontFamily: f.regular }]}>
        {state === 'breathing'
          ? (ready ? `${elapsed}s. You can finish whenever you like.` : `${elapsed}s of ${Math.round((status?.minMs ?? 60000) / 1000)}s`)
          : result || 'One minute of slow breathing. Meditating alongside others grows Charisma too.'}
      </Text>

      <Pressable onPress={state === 'breathing' ? end : begin} accessibilityRole="button"
        style={({ pressed }) => [styles.primary, { backgroundColor: t.accent, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <Text style={[styles.primaryText, { color: t.onAccent, fontFamily: f.semi }]}>
          {state === 'breathing' ? 'Finish' : state === 'done' ? 'Again' : 'Start breathing'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 18, alignItems: 'stretch' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { fontSize: 14, lineHeight: 20 },
  center: { textAlign: 'center' },
  stage: { height: 240, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 220, height: 220, borderRadius: 110, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cue: { fontSize: 26, textAlign: 'center', letterSpacing: -0.3 },
  primary: { borderRadius: 999, paddingVertical: 17, alignItems: 'center' },
  primaryText: { fontSize: 17 },
});
