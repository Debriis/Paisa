import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Screen, Button, Heading, Muted } from '../../src/components/ui';
import Buglu from '../../src/components/Buglu';
import { Sky, Wordmark, GlassJar } from '../../src/components/PaisaArt';

const rupees = value => '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const names = { Transport: 'Travel', Entertainment: 'Fun', 'Fixed Expenses': 'Essentials' };

export default function Home() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (refresh) setError('');
    Promise.all([api.balance(), api.budgets(), api.transactions()]).then(([balance, budgets, activity]) => {
      if (active) setData({ balance, budgets: budgets.budgets, activity: activity.transactions.slice(0, 2) });
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [refresh]));
  if (error || !data) return <Screen><Muted>{error || 'Loading your balance…'}</Muted>
    {!!error && <Button title="Try again" onPress={() => setRefresh(n => n+1)}/>}</Screen>;

  const { balance, budgets, activity } = data;
  const name = balance.profile?.full_name?.trim().split(/\s+/)[0];
  const jars = [
    ...budgets.filter(b => b.period === 'month' && Number(b.monthly_limit) > 0).map(b => ({
      name: b.category_name, value: b.remaining, target: b.monthly_limit, planned: true,
    })),
    ...balance.jars.filter(j => j.kind !== 'spendable' && (Number(j.balance) || Number(j.target))).map(j => ({
      name: j.name, value: j.balance, target: j.target,
    })),
  ];
  const jarWidth = Math.min(98, Math.max(76, (Math.min(width, 560) - 40) / Math.min(4, Math.max(1, jars.length))));
  const size = Math.min(174, width * .43);
  const income = Number(balance.profile?.monthly_income);
  const level = balance.total > 0 ? Math.max(.06, income ? balance.total / income : 1) : 0;
  const card = { backgroundColor: theme.surface, borderRadius: 22, padding: 16 };
  const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' };
  return <Screen contentStyle={{ maxWidth: 560, paddingTop: 12, gap: 14 }}>
    <Sky/>
    <View style={row}>
      <Wordmark/>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/(tabs)/settings')}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft, borderRadius: 22, borderWidth: 2, borderColor: theme.surface }}>
        <Text style={{ color: theme.primary, fontSize: 18, fontWeight: '800' }}>{name?.[0]?.toUpperCase() || 'P'}</Text>
      </Pressable>
    </View>
    <Heading size="display">{name ? 'Hey ' + name + '!' : 'Hey there!'}</Heading>
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <GlassJar main size={size} level={level}/>
      <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
        <View style={{ ...card, paddingHorizontal: 10, width: '100%', alignItems: 'center' }}>
          <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>Your balance</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: theme.text, fontWeight: '900', fontSize: 29, letterSpacing: -1, marginTop: 4 }}>{rupees(balance.total)}</Text>
        </View>
        <View style={{ marginLeft: -size * .46 }}><Buglu size={size * .62}/></View>
      </View>
    </View>
    <View style={row}>
      <Heading size="h2">Your jars</Heading>
      <Pressable hitSlop={12} onPress={() => router.push('/(tabs)/jars')}><Text style={{ color: theme.primary, fontWeight: '700' }}>Manage</Text></Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={jars.length > 4} contentContainerStyle={{ paddingBottom: 5 }}>
      {jars.map((jar, i) => <Pressable key={i} onPress={() => router.push(jar.planned ? '/(tabs)/budgets' : '/(tabs)/jars')}
        style={{ width: jarWidth, alignItems: 'center', paddingHorizontal: 2, gap: 3 }}>
        <GlassJar size={Math.min(82, jarWidth - 8)} tint={i} level={Number(jar.target) ? jar.value / jar.target : Number(jar.value) > 0 ? 1 : 0}/>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontWeight: '700', color: theme.text, fontSize: 12, textAlign: 'center' }}>{names[jar.name] || jar.name}</Text>
        <Text style={{ fontWeight: '800', color: theme.text, fontSize: 13 }} numberOfLines={1} adjustsFontSizeToFit>{rupees(jar.value)}</Text>
        <Muted style={{ fontSize: 10 }}>{jar.planned ? 'Budget left' : 'Reserved'}</Muted>
      </Pressable>)}
      {!jars.length && <Button title="Plan a category" onPress={() => router.push('/(tabs)/budgets')}/>}
    </ScrollView>
    <Pressable onPress={() => router.push('/(tabs)/settings')} style={{ ...card, ...row, backgroundColor: theme.primarySoft, gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: theme.text }}>Safe to spend today</Text>
        <Text style={{ fontSize: 31, fontWeight: '900', color: theme.primary }}>{balance.safeToday == null ? '—' : rupees(balance.safeToday)}</Text>
      </View>
      <Text style={{ fontWeight: '600', color: theme.success, maxWidth: '42%' }}>{balance.daysLeft > 0 ? balance.daysLeft + ' days left' : 'Set next allowance date'}</Text>
    </Pressable>
    <View style={row}>
      <Heading size="h2">Recent activity</Heading>
      <Pressable hitSlop={12} onPress={() => router.push('/(tabs)/transactions')}><Text style={{ color: theme.primary, fontWeight: '700' }}>See all</Text></Pressable>
    </View>
    <View style={{ ...card, gap: 14 }}>
      {!activity.length && <Muted>No activity yet. Tap the mic to add your first expense.</Muted>}
      {activity.map(t => <Pressable key={t.id} onPress={() => router.push('/(tabs)/transactions')} style={row}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.text, fontWeight: '700' }}>{t.merchant || t.type}</Text>
          <Muted>{t.category_name} · {new Date(t.occurred_at).toLocaleDateString('en-IN', {day:'numeric',month:'short'})}</Muted>
        </View>
        <Text style={{ fontWeight: '700', color: theme.text }}>{['USER_CONFIRMED','VERIFIED'].includes(t.status) ? rupees(t.amount) : t.status}</Text>
      </Pressable>)}
    </View>
  </Screen>;
}
