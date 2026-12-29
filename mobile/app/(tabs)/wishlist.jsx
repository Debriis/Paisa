import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Alert, View, Text } from 'react-native';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Screen, Heading, Muted, Button, Input, ProgressBar, Spacer, Card } from '../../src/components/ui';
import { jellyColors } from '../../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function Wishlist() {
  const { theme } = useTheme();
  const [profile, setProfile] = useState(null);
  const [goals, setGoals] = useState([]);
  const [goal, setGoal] = useState('');
  const [target, setTarget] = useState('');
  const load = useCallback(async () => {
    try {
      const [result, account] = await Promise.all([api.goals(), api.profile()]);
      setGoals(result.goals);
      setProfile(account.profile);
    }
    catch (error) { Alert.alert('Wishlist', error.message); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function createGoal() {
    try { await api.createGoal({ name: goal, target_amount: target }); setGoal(''); setTarget(''); await load(); }
    catch (e) { Alert.alert('Goal', e.message); }
  }

  return <Screen><Heading>Wishlist</Heading><Spacer />
    {Number(profile?.savings_target) > 0 && <Card style={{ marginBottom: 14, backgroundColor: theme.primarySoft }}>
      <Heading size="h2">Monthly savings plan</Heading>
      <Text style={{ color: theme.text, fontSize: 26, fontWeight: '800', marginVertical: 6 }}>{inr(profile.savings_target)}</Text>
      <Muted>Preferred target · Minimum {inr(profile.savings_floor)}</Muted>
    </Card>}
    <Card>
<Heading size="h2">Planned purchases</Heading>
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
            <Input label="Item name" value={goal} onChangeText={setGoal} placeholder="Headphones" />
            <Input label="Target (₹)" value={target} onChangeText={setTarget} keyboardType="numeric" placeholder="10000" />
            <Button title="Create goal" variant="secondary" onPress={createGoal} />
          </Card><Spacer /><Button title="Talk to PAISA" onPress={() => router.push('/(tabs)/agent')} /></Screen>;
}
