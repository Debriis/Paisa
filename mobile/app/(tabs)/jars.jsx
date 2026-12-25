import { useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { View, Text, Alert, useWindowDimensions } from 'react-native';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, ProgressBar, SectionHeader, EmptyState, Chip } from '../../src/components/ui';
import JellyMascot from '../../src/components/JellyMascot';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function Jars() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [jars, setJars] = useState([]);
  const [amount, setAmount] = useState('');
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [history, setHistory] = useState([]);
  const [goals, setGoals] = useState([]);
  const [goal, setGoal] = useState('');
  const [target, setTarget] = useState('');
  const retry = useRef(null);

  const load = useCallback(async () => {
    try {
      const j = await api.jars();
      setJars(j.jars || []);
      setHistory((await api.jarHistory()).history || []);
      setGoals((await api.goals()).goals || []);
    } catch (e) { Alert.alert('Error', e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function transfer() {
    if (!fromId || !toId) { Alert.alert('Move money', 'Choose a source jar and a destination jar.'); return; }
    if (!amount || Number(amount) <= 0) { Alert.alert('Move money', 'Enter a valid amount.'); return; }
    try {
      const fingerprint = JSON.stringify([fromId, toId, amount]);
      if (retry.current?.fingerprint !== fingerprint) retry.current = { fingerprint, id: Date.now().toString() + Math.random().toString(36).slice(2) };
      await api.transfer({ from_jar_id: fromId, to_jar_id: toId, amount, request_id: retry.current.id });
      retry.current = null;
      setAmount(''); load();
    } catch (e) { Alert.alert('Error', e.message); }
  }

  async function createGoal() {
    try { await api.createGoal({ name: goal, target_amount: target }); setGoal(''); setTarget(''); await load(); }
    catch (e) { Alert.alert('Goal', e.message); }
  }

  const spendable = jars.find(j => j.kind === 'spendable');
  const savings = jars.find(j => j.kind === 'savings');
  const fixed = jars.find(j => j.kind === 'custom' && j.name === 'Fixed Expenses');
  const savingsTarget = Number(savings?.target || 0);
  const savingsBalance = Number(savings?.balance || 0);
  const savingsPct = savingsTarget > 0 ? (savingsBalance / savingsTarget) * 100 : 0;
  const total = jars.reduce((s, j) => s + Number(j.balance || 0), 0);

  return (
    <Screen>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 150 : 118} color="save" mood="happy" />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="JELLY 03 · SAVE" tone="success" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Give every rupee a home.</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>Virtual jars show where your real recorded money sits. They are not bank transfers.</Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
        <Card style={{ flex: 1.2, borderRadius: radii.xl, backgroundColor: theme.text, borderColor: theme.text }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ color: theme.bg, opacity: 0.7, fontWeight: '600', fontSize: 12 }}>Savings jar</Text>
              <Text style={{ color: theme.bg, fontSize: 36, fontWeight: '800', marginTop: 4 }}>{inr(savingsBalance)}</Text>
              <Text style={{ color: theme.bg, opacity: 0.72, fontSize: 13, marginTop: 2 }}>of {savingsTarget > 0 ? inr(savingsTarget) : 'no target'} planned</Text>
            </View>
            <View style={{ width: 72, height: 92, borderWidth: 3, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 26, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: 'rgba(255,255,255,0.08)' }}>
              <View style={{ height: `${Math.max(4, Math.min(100, savingsPct))}%`, backgroundColor: jellyColors.save.base }} />
            </View>
          </View>
          <ProgressBar value={savingsPct} color={jellyColors.save.base} trackColor="rgba(255,255,255,0.18)" style={{ marginTop: 14 }} />
          <Text style={{ color: theme.bg, fontWeight: '700', fontSize: 13, marginTop: 8 }}>{savingsTarget > 0 ? `${Math.round(savingsPct)}% of target funded` : 'Set a savings target in onboarding to track progress.'}</Text>
        </Card>
        <Card style={{ flex: 0.8, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.spend.base }}>
          <Muted style={{ fontWeight: '700' }}>TOTAL IN JARS</Muted>
          <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', marginTop: 4 }}>{inr(total)}</Text>
          <Muted style={{ marginTop: 4 }}>Jars only hold actual recorded money.</Muted>
          <Spacer size="sm" />
          <Muted>Spendable {inr(spendable?.balance)}</Muted>
          <Muted>Fixed expenses {inr(fixed?.balance)}</Muted>
        </Card>
      </View>

      <Spacer size="xl" />
      <SectionHeader title="Your jars" />
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, flexWrap: 'wrap' }}>
        {jars.map(j => {
          const color = j.kind === 'savings' ? jellyColors.save.base : j.kind === 'spendable' ? jellyColors.spend.base : jellyColors.plan.base;
          return (
            <Card key={j.id} style={{ flex: wide ? 1 : undefined, minWidth: wide ? 220 : undefined, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: color }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15 }}>{j.name}</Text>
                {j.locked ? <Badge label="LOCKED" tone="warning" /> : <Badge label={j.kind.toUpperCase()} tone={j.kind === 'savings' ? 'success' : 'primary'} />}
              </View>
              <Text style={{ color: theme.text, fontSize: 26, fontWeight: '800', marginTop: 6 }}>{inr(j.balance)}</Text>
              <Muted style={{ marginTop: 2 }}>{j.target ? `Planned target ${inr(j.target)}` : j.kind === 'spendable' ? 'Free to spend' : 'Monthly reserve'}</Muted>
            </Card>
          );
        })}
      </View>

      <Spacer size="xl" />
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1 : undefined, width: '100%' }}>
          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Move money</Heading>
            <Muted style={{ marginTop: 4 }}>Move available money between jars. Locked jars cannot be a source.</Muted>
            <Spacer size="sm" />
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 12, marginBottom: 6 }}>FROM</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {jars.filter(j => !j.locked).map(j => <Chip key={j.id} label={j.name} active={fromId === j.id} onPress={() => { setFromId(j.id); if (toId === j.id) setToId(''); }} />)}
            </View>
            <Spacer size="sm" />
            <Text style={{ color: theme.muted, fontWeight: '700', fontSize: 12, marginBottom: 6 }}>TO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {jars.filter(j => j.id !== fromId).map(j => <Chip key={j.id} label={j.name} active={toId === j.id} onPress={() => setToId(j.id)} />)}
            </View>
            <Spacer size="sm" />
            <Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="0" />
            <Button title="Transfer between jars" onPress={transfer} />
          </Card>
        </View>

        <View style={{ flex: wide ? 1 : undefined, width: '100%', gap: spacing.md }}>
          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Savings goals</Heading>
            {goals.length === 0 ? <Muted style={{ marginTop: 6 }}>No goals yet. Give your savings a name.</Muted> : goals.map(g => {
              const pct = Number(g.target_amount) > 0 ? (Number(g.current_amount) / Number(g.target_amount)) * 100 : 0;
              return (
                <View key={g.id} style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>{g.name}</Text>
                    <Text style={{ color: theme.muted, fontSize: 12, fontWeight: '600' }}>{inr(g.current_amount)} / {inr(g.target_amount)}</Text>
                  </View>
                  <ProgressBar value={pct} color={jellyColors.save.base} height={7} style={{ marginTop: 5 }} />
                </View>
              );
            })}
            <Spacer size="sm" />
            <Input label="Goal name" value={goal} onChangeText={setGoal} placeholder="Emergency fund" />
            <Input label="Target (₹)" value={target} onChangeText={setTarget} keyboardType="numeric" placeholder="10000" />
            <Button title="Create goal" variant="secondary" onPress={createGoal} />
          </Card>
          <Card style={{ borderRadius: radii.xl }}>
            <Heading size="h2">Allocation history</Heading>
            {history.length === 0 ? <Muted style={{ marginTop: 6 }}>No jar transfers yet.</Muted> : history.map(h => (
              <View key={h.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                <Text style={{ color: theme.textSoft, fontSize: 13 }}>{h.from_name} → {h.to_name}</Text>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>{inr(h.amount)}</Text>
              </View>
            ))}
          </Card>
        </View>
      </View>
    </Screen>
  );
}
