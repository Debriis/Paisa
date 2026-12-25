import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View, Text, Alert, useWindowDimensions } from 'react-native';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, ProgressBar, SectionHeader, EmptyState, Chip } from '../../src/components/ui';
import JellyMascot from '../../src/components/JellyMascot';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const PERIODS = ['day', 'week', 'month'];

export default function Budgets() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [budgets, setBudgets] = useState([]);
  const [category, setCategory] = useState('Food');
  const [limit, setLimit] = useState('');
  const [period, setPeriod] = useState('month');

  const load = useCallback(async () => {
    try { const b = await api.budgets(); setBudgets(b.budgets || []); }
    catch (e) { Alert.alert('Error', e.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save() {
    if (!category.trim()) { Alert.alert('Budget', 'Enter a category.'); return; }
    if (!limit || Number(limit) <= 0) { Alert.alert('Budget', 'Enter a valid limit.'); return; }
    try { await api.upsertBudget({ category: category.trim(), period, monthly_limit: Number(limit) }); setLimit(''); load(); }
    catch (e) { Alert.alert('Error', e.message); }
  }

  async function remove(id) {
    try { await api.deleteBudget(id); load(); } catch (e) { Alert.alert('Error', e.message); }
  }

  const over = budgets.some(b => Number(b.remaining) < 0);
  const totalLimit = budgets.reduce((s, b) => s + Number(b.monthly_limit || 0), 0);
  const totalSpent = budgets.reduce((s, b) => s + Number(b.spent || 0), 0);

  return (
    <Screen>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 150 : 118} color="plan" mood={over ? 'warning' : 'happy'} />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="JELLY 04 · PLAN" tone="warning" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Set the limit before the spend.</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>Category budgets turn your monthly plan into clear guardrails.</Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, marginBottom: spacing.xl }}>
        <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.plan.base }}>
          <Muted style={{ fontWeight: '700' }}>TOTAL BUDGETED</Muted>
          <Text style={{ color: theme.text, fontSize: 28, fontWeight: '800', marginTop: 4 }}>{inr(totalLimit)}</Text>
          <Muted style={{ marginTop: 4 }}>{inr(totalSpent)} spent across {budgets.length} budget{budgets.length === 1 ? '' : 's'}</Muted>
        </Card>
        <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: over ? theme.danger : jellyColors.save.base }}>
          <Muted style={{ fontWeight: '700' }}>STATUS</Muted>
          <Text style={{ color: over ? theme.danger : theme.success, fontSize: 24, fontWeight: '800', marginTop: 4 }}>{over ? 'Some limits need attention' : budgets.length ? 'All within limits' : 'No budgets yet'}</Text>
          <Muted style={{ marginTop: 4 }}>{over ? 'The Plan jelly is watching the overspent categories.' : 'Budgets update from your real transactions.'}</Muted>
        </Card>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 0.85 : undefined, width: '100%' }}>
          <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 16 }}>
            <Heading size="h2">{budgets.length ? 'Adjust a limit' : 'Set a spending limit'}</Heading>
            <Muted style={{ marginTop: 4, marginBottom: spacing.md }}>The same category and period updates the existing limit.</Muted>
            <Input label="Category" value={category} onChangeText={setCategory} placeholder="Food, Transport, Shopping…" />
            <Muted style={{ fontWeight: '700', fontSize: 12, marginBottom: 6 }}>PERIOD</Muted>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
              {PERIODS.map(p => <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} active={period === p} onPress={() => setPeriod(p)} />)}
            </View>
            <Input label="Limit (₹)" value={limit} onChangeText={setLimit} keyboardType="numeric" placeholder="5000" />
            <Button title="Save budget" onPress={save} />
          </Card>
        </View>

        <View style={{ flex: wide ? 1.15 : undefined, width: '100%' }}>
          <SectionHeader title="Your category budgets" action="Refresh" onAction={load} />
          {budgets.length === 0 ? <EmptyState title="No category budgets yet" body="Set a monthly limit for Food, Transport or any category you use." /> : budgets.map(b => {
            const pct = Number(b.percent || 0);
            const isOver = Number(b.remaining) < 0;
            const color = isOver ? theme.danger : pct >= 80 ? theme.warning : jellyColors.plan.base;
            return (
              <Card key={b.id} style={{ marginBottom: spacing.md, borderRadius: radii.xl, borderLeftWidth: 4, borderLeftColor: color }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }}>{b.category_name}</Text>
                    <Muted>{b.period} limit · {inr(b.monthly_limit)}</Muted>
                  </View>
                  <Badge label={isOver ? 'OVER LIMIT' : `${Math.round(pct)}% USED`} tone={isOver ? 'danger' : pct >= 80 ? 'warning' : 'success'} />
                </View>
                <ProgressBar value={pct} color={color} height={10} style={{ marginTop: 12 }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                  <View><Muted>Spent</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 15 }}>{inr(b.spent)}</Text></View>
                  <View><Muted>Remaining</Muted><Text style={{ color: isOver ? theme.danger : theme.success, fontWeight: '800', fontSize: 15 }}>{inr(Math.abs(b.remaining))} {isOver ? 'over' : 'left'}</Text></View>
                  <View><Muted>Projected</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 15 }}>{inr(b.predicted)}</Text></View>
                </View>
                <Button title="Remove budget" variant="danger" style={{ marginTop: 12, minHeight: 36, paddingVertical: 7 }} onPress={() => remove(b.id)} />
              </Card>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
