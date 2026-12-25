import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge } from '../src/components/ui';
import JellyMascot from '../src/components/JellyMascot';
import { radii, spacing } from '../src/theme/tokens';

function toNum(v) { const n = Number(v); return Number.isFinite(n) ? n : NaN; }

function normalizeDate(v) {
  const s = String(v || '').trim();
  if (s === '') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    return `${m[3]}-${mm}-${dd}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

export default function Onboarding() {
  const { theme } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const [income, setIncome] = useState('');
  const [balance, setBalance] = useState('');
  const [fixed, setFixed] = useState('');
  const [savings, setSavings] = useState('');
  const [daily, setDaily] = useState('');
  const [nextIncome, setNextIncome] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const p = await api.profile();
        if (p.profile && p.profile.onboarding_complete) router.replace('/(tabs)');
      } catch (e) {}
    })();
  }, [router]);

  const preview = useMemo(() => {
    const inc = toNum(income) || 0;
    const fx = toNum(fixed || '0') || 0;
    const sv = toNum(savings || '0') || 0;
    const bal = toNum(balance) || 0;
    return { plannedLeft: Math.max(0, inc - fx - sv), fx, sv, bal, valid: inc > 0 && fx + sv <= inc };
  }, [income, fixed, savings, balance]);

  function validate() {
    const inc = toNum(income);
    const bal = toNum(balance);
    const fx = toNum(fixed || '0');
    const sv = toNum(savings || '0');
    const dl = toNum(daily || '0');
    if (!Number.isFinite(inc) || inc < 0) return 'Monthly income must be a valid non-negative amount.';
    if (!Number.isFinite(bal) || bal < 0) return 'Current balance must be a valid non-negative amount.';
    if (!Number.isFinite(fx) || fx < 0) return 'Fixed expenses must be a valid non-negative amount.';
    if (!Number.isFinite(sv) || sv < 0) return 'Savings target must be a valid non-negative amount.';
    if (!Number.isFinite(dl) || dl < 0) return 'Daily spending limit must be a valid non-negative amount.';
    if (fx + sv > inc) return 'Planned fixed expenses and savings target cannot exceed monthly income.';
    const nd = nextIncome.trim() === '' ? null : normalizeDate(nextIncome);
    if (nextIncome.trim() !== '' && nd === null) return 'Next income date must be YYYY-MM-DD (or DD/MM/YYYY).';
    return null;
  }

  async function finish() {
    const v = validate();
    if (v) { setError(v); return; }
    setError('');
    setSubmitting(true);
    try {
      const nd = nextIncome.trim() === '' ? null : normalizeDate(nextIncome);
      await api.onboarding({
        monthly_income: toNum(income),
        current_balance: toNum(balance),
        fixed_expenses: toNum(fixed || '0'),
        savings_target: toNum(savings || '0'),
        daily_limit: toNum(daily || '0'),
        income_frequency: 'monthly',
        next_income_date: nd,
      });
      const p = await api.profile();
      if (!p.profile || !p.profile.onboarding_complete) throw new Error('Onboarding did not complete. Please try again.');
      router.replace('/(tabs)');
    } catch (e) {
      setError(e && e.message ? e.message : 'Onboarding failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen contentStyle={{ maxWidth: 980 }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 18, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 150 : 118} color={error ? 'plan' : focused ? 'ai' : 'insights'} mood={error ? 'warning' : submitting ? 'thinking' : 'idle'} look={focused ? 'right' : 'center'} active={!!focused || submitting} />
        <View style={{ flex: 1 }}>
          <Badge label="STEP 1 OF 1 · YOUR MONEY BLUEPRINT" tone="accent" />
          <Heading size="display" style={{ marginTop: 8 }}>Let{"'"}s shape your money plan.</Heading>
          <Muted style={{ marginTop: 6, fontSize: 14, lineHeight: 21 }}>
            Monthly income is your planned monthly earnings. Current balance is the actual cash you have now. Your jars are funded only from your current balance. Planned monthly expenses and savings are checked against income.
          </Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 1.25 : undefined, width: '100%' }}>
          <Card style={{ borderRadius: radii.xl, padding: wide ? 24 : 18 }}>
            {error ? (
              <View accessibilityRole="alert" style={{ backgroundColor: theme.dangerSoft, borderRadius: radii.md, padding: 12, marginBottom: spacing.md, borderWidth: 1, borderColor: theme.danger }}>
                <Text style={{ color: theme.danger, fontWeight: '600', fontSize: 13 }}>{error}</Text>
              </View>
            ) : null}
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16, marginBottom: 10 }}>Monthly plan</Text>
            <Input label="Monthly income (₹)" value={income} onChangeText={setIncome} keyboardType="numeric" placeholder="e.g. 33000" onFocus={() => setFocused('income')} onBlur={() => setFocused(null)} />
            <Input label="Fixed monthly expenses (₹)" value={fixed} onChangeText={setFixed} keyboardType="numeric" placeholder="Rent, bills, fees" onFocus={() => setFocused('fixed')} onBlur={() => setFocused(null)} />
            <Input label="Savings target (₹)" value={savings} onChangeText={setSavings} keyboardType="numeric" placeholder="What you want to set aside" onFocus={() => setFocused('savings')} onBlur={() => setFocused(null)} />
            <View style={{ height: 1, backgroundColor: theme.border, marginVertical: spacing.sm }} />
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16, marginBottom: 10 }}>Cash on hand</Text>
            <Input label="Current balance (₹)" value={balance} onChangeText={setBalance} keyboardType="numeric" placeholder="Actual money available now" onFocus={() => setFocused('balance')} onBlur={() => setFocused(null)} />
            <Input label="Daily spending limit (₹)" value={daily} onChangeText={setDaily} keyboardType="numeric" placeholder="Optional guide for each day" onFocus={() => setFocused('daily')} onBlur={() => setFocused(null)} />
            <Input label="Next income date (YYYY-MM-DD, optional)" value={nextIncome} onChangeText={setNextIncome} placeholder="e.g. 2026-01-01" />
            <Button title={submitting ? 'Shaping your plan…' : 'Create my money plan'} onPress={finish} disabled={submitting} style={{ marginTop: 4, minHeight: 50 }} />
          </Card>
        </View>

        <View style={{ flex: wide ? 0.75 : undefined, width: '100%', gap: spacing.md }}>
          <Card style={{ borderRadius: radii.xl, backgroundColor: theme.primarySoft, borderColor: theme.primary }}>
            <Muted style={{ color: theme.primary, fontWeight: '800', fontSize: 11, letterSpacing: 0.6 }}>PLANNED MONTHLY ALLOCATION</Muted>
            <View style={{ marginTop: 12, gap: 10 }}>
              <PlanRow label="Fixed expenses" value={preview.fx} color={theme.warning} />
              <PlanRow label="Savings target" value={preview.sv} color={theme.success} />
              <PlanRow label="Left to spend" value={preview.plannedLeft} color={theme.primary} />
            </View>
            <View style={{ height: 1, backgroundColor: theme.primary, opacity: 0.2, marginVertical: 12 }} />
            <Text style={{ color: theme.text, fontSize: 12, fontWeight: '600' }}>
              {preview.fx + preview.sv > (toNum(income) || 0) && income ? 'Planned amounts are higher than monthly income.' : 'Planned amounts fit inside monthly income.'}
            </Text>
          </Card>
          <Card style={{ borderRadius: radii.xl }}>
            <Muted style={{ fontWeight: '800', fontSize: 11, letterSpacing: 0.6 }}>FUNDED FROM CURRENT BALANCE</Muted>
            <Text style={{ color: theme.text, fontSize: 28, fontWeight: '800', marginTop: 6 }}>₹{(toNum(balance) || 0).toLocaleString('en-IN')}</Text>
            <Muted style={{ marginTop: 4 }}>Jars never receive more than this amount. We never invent money or auto-increase your balance.</Muted>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

function PlanRow({ label, value, color }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ color: theme.textSoft, fontSize: 13, fontWeight: '600', flex: 1 }}>{label}</Text>
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '800' }}>₹{Number(value || 0).toLocaleString('en-IN')}</Text>
    </View>
  );
}
