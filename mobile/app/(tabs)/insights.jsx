import React, { useCallback, useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Spacer, Screen, Badge, ProgressBar, SectionHeader, EmptyState, Chip } from '../../src/components/ui';
import JellyMascot from '../../src/components/JellyMascot';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const COLORS = [jellyColors.spend.base, jellyColors.plan.base, jellyColors.save.base, jellyColors.insights.base, jellyColors.ai.base, '#0EA5E9'];

export default function Insights() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [period, setPeriod] = useState('weekly');
  const [weekly, setWeekly] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [w, m] = await Promise.all([api.reportWeekly(), api.reportMonthly()]);
      setWeekly(w.report || w);
      setMonthly(m.report || m);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const report = period === 'weekly' ? weekly : monthly;
  const categories = report?.categories || [];
  const maxCat = categories.reduce((m, c) => Math.max(m, Number(c.spent || 0)), 0) || 1;
  const income = Number(report?.income || 0);
  const expense = Number(report?.expense || 0);
  const net = income - expense;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.md }}>
        <Button title="Talk to PAISA" variant="secondary" onPress={() => router.push('/(tabs)/agent')} style={{ paddingVertical: 8, paddingHorizontal: 12, minHeight: 38 }} />
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 150 : 118} color="insights" mood={net < 0 ? 'warning' : 'happy'} active={loading} />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="JELLY 05 · INSIGHTS" tone="accent" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>See the pattern.</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>
            PAISA reads your real recorded transactions and turns them into weekly and monthly signals.
          </Muted>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.lg }}>
        <Chip label="Weekly" active={period === 'weekly'} onPress={() => setPeriod('weekly')} />
        <Chip label="Monthly" active={period === 'monthly'} onPress={() => setPeriod('monthly')} />
        <Chip label="Statements & export" active={false} onPress={() => router.push('/records')} />
      </View>

      {loading ? <Card><Muted>Reading your money patterns…</Muted></Card> : null}
      {error ? <Card style={{ borderColor: theme.danger }}><Text style={{ color: theme.danger, fontWeight: '700' }}>{error}</Text><Button title="Try again" variant="secondary" onPress={load} style={{ marginTop: 10 }} /></Card> : null}

      {!loading && !error && report ? (
        <>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.insights.base }}>
              <Muted style={{ fontWeight: '700' }}>{period.toUpperCase()} INCOME</Muted>
              <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', marginTop: 4 }}>{inr(income)}</Text>
              <Muted style={{ marginTop: 4 }}>Money recorded in this period</Muted>
            </Card>
            <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.spend.base }}>
              <Muted style={{ fontWeight: '700' }}>{period.toUpperCase()} SPENDING</Muted>
              <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', marginTop: 4 }}>{inr(expense)}</Text>
              {period === 'weekly' ? <Muted style={{ marginTop: 4 }}>{report.previousWeekExpense != null ? `${inr(Math.abs(report.change))} ${report.change >= 0 ? 'more' : 'less'} than last week` : 'No prior week to compare'}</Muted> : <Muted style={{ marginTop: 4 }}>Projected month-end {inr(report.projectedMonthEndExpense)}</Muted>}
            </Card>
            <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: net >= 0 ? jellyColors.save.base : theme.danger }}>
              <Muted style={{ fontWeight: '700' }}>NET SAVED</Muted>
              <Text style={{ color: net >= 0 ? theme.success : theme.danger, fontSize: 30, fontWeight: '800', marginTop: 4 }}>{inr(net)}</Text>
              <Muted style={{ marginTop: 4 }}>{income > 0 ? `${savingsRate}% savings rate` : 'No income recorded yet'}</Muted>
            </Card>
          </View>

          <Spacer size="xl" />
          <SectionHeader title="Where your money goes" />
          <Card style={{ borderRadius: radii.xl }}>
            {categories.length === 0 ? <EmptyState title="No spending yet" body="Add expenses and this chart will fill with real categories." /> : categories.map((c, i) => {
              const pct = Math.round((Number(c.spent) / (expense || 1)) * 100);
              return (
                <View key={c.name} style={{ marginBottom: i === categories.length - 1 ? 0 : 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>{c.name}</Text>
                    <Text style={{ color: theme.muted, fontWeight: '600', fontSize: 12 }}>{inr(c.spent)} · {pct}%</Text>
                  </View>
                  <ProgressBar value={(Number(c.spent) / maxCat) * 100} color={COLORS[i % COLORS.length]} height={10} />
                </View>
              );
            })}
          </Card>

          <Spacer size="lg" />
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            <Card style={{ flex: 1, borderRadius: radii.xl }}>
              <Muted style={{ fontWeight: '700' }}>SMART READS</Muted>
              <InsightLine color={jellyColors.spend.base} text={expense > income && income > 0 ? 'You are spending more than you recorded as income. Check the biggest category first.' : 'Spending is within recorded income for this period.'} />
              <InsightLine color={jellyColors.save.base} text={savingsRate >= 20 ? 'Your savings rate is healthy. Keep the Save jelly topped up.' : savingsRate > 0 ? 'A small positive gap is forming. Move part of it into savings.' : 'No savings gap yet. Start with one small category limit.'} />
              <InsightLine color={jellyColors.plan.base} text={categories[0] ? `${categories[0].name} is your biggest spend at ${inr(categories[0].spent)}. Set a limit for it in Plan.` : 'Add more expenses to get a category recommendation.'} />
            </Card>
            <Card style={{ flex: 1, borderRadius: radii.xl }}>
              <Muted style={{ fontWeight: '700' }}>REPORTING DETAILS</Muted>
              {period === 'weekly' && report.largestExpenses?.length ? (
                <>
                  <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8, marginBottom: 4 }}>Largest expenses</Text>
                  {report.largestExpenses.slice(0, 4).map((e, i) => <Muted key={i}>{e.merchant || 'Expense'} · {inr(e.amount)}</Muted>)}
                </>
              ) : null}
              {period === 'monthly' && report.recurring?.length ? (
                <>
                  <Text style={{ color: theme.text, fontWeight: '700', marginTop: 8, marginBottom: 4 }}>Recurring patterns</Text>
                  {report.recurring.slice(0, 4).map((e, i) => <Muted key={i}>{e.merchant || 'Merchant'} · {e.occurrences} times · {inr(e.total)}</Muted>)}
                </>
              ) : null}
              {period === 'weekly' && !report.largestExpenses?.length ? <Muted style={{ marginTop: 6 }}>No weekly expenses yet.</Muted> : null}
              {period === 'monthly' && !report.recurring?.length ? <Muted style={{ marginTop: 6 }}>No repeating monthly patterns yet.</Muted> : null}
            </Card>
          </View>
        </>
      ) : null}

      <Spacer size="xl" />
      <Button title="Open reports, statements and Excel export" variant="secondary" onPress={() => router.push('/records')} />
    </Screen>
  );
}

function InsightLine({ color, text }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginTop: 5 }} />
      <Text style={{ color: theme.textSoft, fontSize: 13, lineHeight: 19, flex: 1 }}>{text}</Text>
    </View>
  );
}
