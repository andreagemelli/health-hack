// Live town quiz on the phone: the same question everyone in town is answering right now.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CheckCircle, Lightbulb, Timer, UsersThree, XCircle } from 'phosphor-react-native';

const POLL_MS = 1500;

export default function Quiz({ t, f, server, code, onReward }) {
  const [round, setRound] = useState(null);
  const [mine, setMine] = useState(null); // { id, choice }
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r = await fetch(`${server}/api/quiz?code=${code}`).then((x) => x.json());
        if (!alive) return;
        setRound(r);
        setError('');
        if (!r.open && mine?.id === r.id && mine.choice === r.answer && !mine.rewarded) {
          setMine((m) => ({ ...m, rewarded: true }));
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          onReward?.('Right answer. Intelligence grows.');
        }
      } catch {
        if (alive) setError('Could not reach the town.');
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => { alive = false; clearInterval(id); };
  }, [server, code, mine]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (choice) => {
    if (!round?.open || mine?.id === round.id) return;
    Haptics.selectionAsync().catch(() => {});
    setMine({ id: round.id, choice });
    await fetch(`${server}/api/quiz/answer`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, id: round.id, choice }),
    }).catch(() => setError('Your answer did not reach the town.'));
  };

  if (!round) return <View style={[styles.skeleton, { backgroundColor: t.line }]} />;
  const answered = mine?.id === round.id;

  return (
    <View style={styles.wrap}>
      <View style={styles.meta}>
        <View style={styles.inline}>
          <Timer size={18} color={t.muted} />
          <Text style={[styles.small, { color: t.muted, fontFamily: f.medium }]}>
            {round.open ? `${round.secondsLeft}s left` : 'Answer revealed'}
          </Text>
        </View>
        <View style={styles.inline}>
          <UsersThree size={18} color={t.muted} />
          <Text style={[styles.small, { color: t.muted, fontFamily: f.medium }]}>{round.players} answering</Text>
        </View>
      </View>

      <Text style={[styles.question, { color: t.text, fontFamily: f.semi }]}>{round.question}</Text>

      <View style={styles.options}>
        {round.options.map((o, i) => {
          const chosen = answered && mine.choice === i;
          const right = !round.open && round.answer === i;
          const wrong = !round.open && chosen && !right;
          return (
            <Pressable key={i} onPress={() => pick(i)} disabled={!round.open || answered} accessibilityRole="button"
              style={({ pressed }) => [styles.option, {
                backgroundColor: right ? t.soft : t.surface,
                borderColor: right ? t.ok : chosen ? t.accent : t.line,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              }]}>
              <Text style={[styles.optionText, styles.flex, { color: t.text, fontFamily: f.medium }]}>{o}</Text>
              {right && <CheckCircle size={22} color={t.ok} weight="fill" />}
              {wrong && <XCircle size={22} color={t.warn} weight="fill" />}
              {!round.open && <Text style={[styles.small, { color: t.muted, fontFamily: f.regular }]}>{round.counts?.[i] ?? 0}</Text>}
            </Pressable>
          );
        })}
      </View>

      {!round.open && !!round.fact && (
        <View style={[styles.fact, { backgroundColor: t.surface, borderColor: t.line }]}>
          <Lightbulb size={20} color={t.accent} weight="fill" />
          <Text style={[styles.small, styles.flex, { color: t.text, fontFamily: f.regular }]}>{round.fact}</Text>
        </View>
      )}
      <Text style={[styles.small, { color: t.muted, fontFamily: f.regular }]}>
        {round.open
          ? (answered ? 'Locked in. Wait for the reveal.' : 'Tap your answer. A right answer grows Intelligence.')
          : 'Next question in a few seconds.'}
      </Text>
      {!!error && <Text style={[styles.small, { color: t.warn, fontFamily: f.regular }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { fontSize: 14, lineHeight: 20 },
  question: { fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  options: { gap: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 18 },
  optionText: { fontSize: 17 },
  fact: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 20, padding: 14, alignItems: 'flex-start' },
  skeleton: { height: 220, borderRadius: 20 },
});
