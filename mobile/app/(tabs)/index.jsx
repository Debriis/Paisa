import React, { useCallback, useState } from 'react';
import { View, Text, Alert, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, ProgressBar, SectionHeader, EmptyState, IconBadge } from '../../src/components/ui';
import JellyMascot from '../../src/components/JellyMascot';
import FiveJellies from '../../src/components/FiveJellies';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const shortDate = (d) => { try { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch { return ''; } };

export default function Home() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [balance, setBalance] = useState(null);
  const [txs, setTxs] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [weekly, setWeekly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [purchaseCategory, setPurchaseCategory] = useState('');
  const [price, setPrice] = useState('');
  const [simulation, setSimulation] = useState(null);
  const [simBusy, setSimBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError('');
      const [b, bud, t, w] = await Promise.all([
        api.balance(),
        api.budgets().catch(() => ({ budgets: [] })),
        api.transactions().catch(() => ({ transactions: [] })),
        api.reportWeekly().catch(() => null),
      ]);
      setBalance(b);
      setBudgets(bud.budgets || []);
      setTxs((t.transactions || []).slice(0, 5));
      setWeekly(w?.report || w || null);
    } catch (e) {
      setBalance(null); setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function checkAffordability() {
    if (!price.trim()) { Alert.alert('Purchase', 'Enter a purchase price first.'); return; }
    setSimBusy(true);
    try { setSimulation(await api.simulate(price, purchaseCategory)); }
    catch (e) { Alert.alert('Purchase', e.message); }
    finally { setSimBusy(false); }
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.bg }}>
        <JellyMascot size={96} color="insights" active />
        <Text style={{ color: theme.muted, marginTop: 12, fontWeight: '600' }}>Waking up your jellies…</Text>
      </View>
    );
  }

  if (!balance) {
    return (
      <Screen contentStyle={{ justifyContent: 'center', alignItems: 'center', maxWidth: 520, flexGrow: 1 }}>
        <JellyMascot size={130} color="plan" mood="warning" />
        <Heading size="h1" style={{ marginTop: 12, textAlign: 'center' }}>Welcome to PAISA</Heading>
        <Muted style={{ marginTop: 8, textAlign: 'center' }}>{error || 'Sign in to manage your money.'}</Muted>
        <Spacer />
        <Button title="Go to sign in" onPress={() => router.push('/account')} />
      </Screen>
    );
  }

  const profile = balance.profile || {};
  const jars = balance.jars || [];
  const savingsJar = jars.find(j => j.kind === 'savings');
  const savingsTarget = Number(savingsJar?.target || profile.savings_target || 0);
  const savingsPct = savingsTarget > 0 ? (Number(balance.savings) / savingsTarget) * 100 : 0;
  const dailyPct = Number(balance.dailyLimit) > 0 ? (Number(balance.todaySpend) / Number(balance.dailyLimit)) * 100 : 0;
  const monthlyBudgets = budgets.filter(b => b.period === 'month');
  const monthlyLimit = monthlyBudgets.reduce((s, b) => s + Number(b.monthly_limit || 0), 0);
  const monthlySpent = monthlyBudgets.reduce((s, b) => s + Number(b.spent || 0), 0);
  const monthlyPct = monthlyLimit > 0 ? (monthlySpent / monthlyLimit) * 100 : 0;
  const overspent = Number(balance.dailyRemaining) < 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.primaryText, fontWeight: '900', fontSize: 18 }}>P</Text>
          </View>
          <View>
            <Text style={{ color: theme.text, fontWeight: '900', fontSize: 19, letterSpacing: 1.5 }}>PAISA</Text>
            <Muted style={{ fontSize: 11 }}>Every rupee has a purpose.</Muted>
          </View>
        </View>
        <Button title="Settings" variant="secondary" onPress={() => router.push('/(tabs)/settings')} style={{ paddingVertical: 8, paddingHorizontal: 12, minHeight: 38 }} />
      </View>

      <Card style={{ borderRadius: radii.xl, overflow: 'hidden', padding: wide ? 26 : 20, backgroundColor: theme.text, borderColor: theme.text }}>
        <View style={{ position: 'absolute', right: -30, top: -40, width: 210, height: 210, borderRadius: 210, backgroundColor: theme.primary, opacity: 0.28 }} />
        <View style={{ position: 'absolute', right: 70, bottom: -80, width: 180, height: 180, borderRadius: 180, backgroundColor: theme.accent, opacity: 0.22 }} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.bg, opacity: 0.7, fontWeight: '600', fontSize: 12 }}>Available balance · recorded estimate</Text>
            <Text style={{ color: theme.bg, fontWeight: '800', fontSize: wide ? 44 : 34, letterSpacing: -1.2, marginTop: 6 }}>{inr(balance.total)}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ color: theme.bg, fontSize: 12, fontWeight: '700' }}>Spendable {inr(balance.spendable)}</Text>
              </View>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ color: theme.bg, fontSize: 12, fontWeight: '700' }}>Savings {inr(balance.savings)}</Text>
              </View>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ color: theme.bg, fontSize: 12, fontWeight: '700' }}>Reserved {inr(balance.reserved)}</Text>
              </View>
            </View>
          </View>
          {wide ? (
            <View style={{ marginLeft: 12 }}>
              <JellyMascot size={112} color={overspent ? 'plan' : 'save'} mood={overspent ? 'warning' : 'happy'} showFace />
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Button title="Add transaction" onPress={() => router.push('/(tabs)/transactions')} style={{ flex: 1 }} />
          <Button title="Talk to PAISA" variant="secondary" onPress={() => router.push('/(tabs)/agent')} style={{ flex: 1, borderColor: 'rgba(255,255,255,0.35)' }} />
        </View>
      </Card>

      <Spacer size="xl" />
      <SectionHeader title="Your money crew" action="Tap a jelly" />
      <FiveJellies onSelect={(j) => router.push(j.route)} />

      <Spacer size="xl" />
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
        <Card style={{ flex: wide ? 1 : undefined, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: overspent ? theme.danger : jellyColors.spend.base }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Muted style={{ fontWeight: '700' }}>{"TODAY'S SPENDING"}</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 26, marginTop: 4 }}>{inr(balance.todaySpend)}</Text></View>
            <IconBadge icon="↗" color={jellyColors.spend.base} bg={theme.dangerSoft} />
          </View>
          <Muted style={{ marginTop: 4 }}>Daily allowance {inr(balance.dailyLimit)}</Muted>
          <ProgressBar value={dailyPct} color={overspent ? theme.danger : jellyColors.spend.base} style={{ marginTop: 10 }} />
          <Text style={{ color: overspent ? theme.danger : theme.success, fontWeight: '700', fontSize: 13, marginTop: 8 }}>
            {overspent ? `Over by ${inr(Math.abs(balance.dailyRemaining))}` : `${inr(balance.dailyRemaining)} remaining today`}
          </Text>
        </Card>
        <Card style={{ flex: wide ? 1 : undefined, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.save.base }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Muted style={{ fontWeight: '700' }}>SAVINGS PROGRESS</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 26, marginTop: 4 }}>{inr(balance.savings)}</Text></View>
            <IconBadge icon="◈" color={jellyColors.save.base} bg={theme.successSoft} />
          </View>
          <Muted style={{ marginTop: 4 }}>Target {savingsTarget > 0 ? inr(savingsTarget) : 'not set'}</Muted>
          <ProgressBar value={savingsPct} color={jellyColors.save.base} style={{ marginTop: 10 }} />
          <Button title="Open money jars" variant="secondary" onPress={() => router.push('/(tabs)/jars')} style={{ marginTop: 12, minHeight: 38, paddingVertical: 8 }} />
        </Card>
      </View>

      <Spacer size="lg" />
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
        <Card style={{ flex: wide ? 1.1 : undefined, borderRadius: radii.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Muted style={{ fontWeight: '700' }}>MONTHLY BUDGETS</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 22, marginTop: 4 }}>{monthlyLimit > 0 ? `${Math.round(monthlyPct)}% used` : 'No limits yet'}</Text></View>
            <IconBadge icon="◎" color={jellyColors.plan.base} bg={theme.warningSoft} />
          </View>
          <ProgressBar value={monthlyPct} color={monthlyPct > 100 ? theme.danger : jellyColors.plan.base} style={{ marginTop: 10 }} />
          <Muted style={{ marginTop: 8 }}>{monthlyLimit > 0 ? `${inr(monthlySpent)} spent of ${inr(monthlyLimit)}` : 'Set category limits in Plan.'}</Muted>
          {monthlyBudgets.slice(0, 3).map(b => (
            <View key={b.id} style={{ marginTop: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: theme.text, fontWeight: '600', fontSize: 12 }}>{b.category_name}</Text><Text style={{ color: b.remaining < 0 ? theme.danger : theme.muted, fontSize: 12, fontWeight: '600' }}>{inr(b.spent)} / {inr(b.monthly_limit)}</Text></View>
              <ProgressBar value={b.percent} height={6} color={b.remaining < 0 ? theme.danger : jellyColors.plan.base} style={{ marginTop: 4 }} />
            </View>
          ))}
          <Button title="Open budgets" variant="secondary" onPress={() => router.push('/(tabs)/budgets')} style={{ marginTop: 12, minHeight: 38, paddingVertical: 8 }} />
        </Card>

        <Card style={{ flex: wide ? 0.9 : undefined, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.insights.base }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Muted style={{ fontWeight: '700' }}>WEEKLY INSIGHT</Muted><Text style={{ color: theme.text, fontWeight: '800', fontSize: 22, marginTop: 4 }}>{weekly ? inr(weekly.expense) : '—'} spent</Text></View>
            <IconBadge icon="⌁" color={jellyColors.insights.base} bg={theme.primarySoft} />
          </View>
          {weekly ? (
            <>
              <Muted style={{ marginTop: 6 }}>Income {inr(weekly.income)} · Net {inr(weekly.savings)}</Muted>
              <Muted style={{ marginTop: 4 }}>{weekly.change > 0 ? `${inr(weekly.change)} more than last week.` : weekly.change < 0 ? `${inr(Math.abs(weekly.change))} less than last week.` : 'Same as last week.'}</Muted>
              {weekly.categories?.[0] ? <Badge label={`Top category: ${weekly.categories[0].name} · ${inr(weekly.categories[0].spent)}`} tone="accent" style={{ marginTop: 10 }} /> : null}
            </>
          ) : <Muted style={{ marginTop: 6 }}>Add a few transactions to unlock weekly insights.</Muted>}
          <Button title="See all insights" variant="secondary" onPress={() => router.push('/insights')} style={{ marginTop: 12, minHeight: 38, paddingVertical: 8 }} />
        </Card>
      </View>

      <Spacer size="xl" />
      <SectionHeader title="Upcoming plan" action="Transactions" onAction={() => router.push('/(tabs)/transactions')} />
      <Card style={{ borderRadius: radii.xl }}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Muted>Fixed monthly expenses</Muted>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 20, marginTop: 2 }}>{inr(profile.fixed_expenses)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Muted>Savings target</Muted>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 20, marginTop: 2 }}>{inr(profile.savings_target)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Muted>Next income</Muted>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 20, marginTop: 2 }}>{profile.next_income_date ? shortDate(profile.next_income_date) : 'Not set'}</Text>
          </View>
        </View>
        <Muted style={{ marginTop: 10 }}>Planned amounts come from monthly income. Jars only hold money you actually have.</Muted>
      </Card>

      <Spacer size="xl" />
      <SectionHeader title="Can I afford it?" />
      <Card style={{ borderRadius: radii.xl }}>
        <Input label="Purchase price (₹)" value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="e.g. 2500" />
        <Input label="Purchase category (optional)" value={purchaseCategory} onChangeText={setPurchaseCategory} placeholder="e.g. Shopping" />
        <Button title={simBusy ? 'Checking…' : 'Check affordability'} onPress={checkAffordability} disabled={simBusy} />
        {simulation ? (
          <View style={{ marginTop: spacing.md, backgroundColor: theme.primarySoft, borderRadius: radii.md, padding: 12 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{simulation.simulation.verdict}</Text>
            <Muted style={{ marginTop: 4 }}>{inr(simulation.simulation.after)} spendable after purchase · {inr(simulation.simulation.upcomingExpenses)} upcoming obligations</Muted>
            <Muted style={{ marginTop: 2 }}>At {inr(simulation.scenarios.cheaperAlternative.amount)}, {inr(simulation.scenarios.cheaperAlternative.after)} remains.</Muted>
          </View>
        ) : null}
      </Card>

      <Spacer size="xl" />
      <SectionHeader title="Recent transactions" action="View all" onAction={() => router.push('/(tabs)/transactions')} />
      {txs.length === 0 ? <EmptyState title="No transactions yet" body="Add your first expense or income to bring the dashboard to life." action="Add a transaction" onAction={() => router.push('/(tabs)/transactions')} /> : txs.map(t => (
        <Card key={t.id} style={{ marginBottom: 8, borderRadius: radii.lg, padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: t.type === 'expense' ? theme.dangerSoft : theme.successSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: t.type === 'expense' ? theme.danger : theme.success, fontWeight: '800' }}>{t.type === 'expense' ? '↗' : '↙'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{t.merchant || t.type}</Text>
                <Muted>{t.category_name || 'Miscellaneous'} · {shortDate(t.occurred_at)}</Muted>
              </View>
            </View>
            <Text style={{ color: t.type === 'expense' ? theme.danger : theme.success, fontWeight: '800', fontSize: 14 }}>{t.type === 'expense' ? '-' : '+'}{inr(t.amount)}</Text>
          </View>
        </Card>
      ))}
      <Spacer />
      <Button title="Reports, export and statements" variant="secondary" onPress={() => router.push('/records')} />
    </Screen>
  );
}
