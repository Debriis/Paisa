import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Alert, Platform, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { Card, Heading, Muted, Button, Input, Spacer, Screen, Badge, SectionHeader, Chip, EmptyState } from '../../src/components/ui';
import { useIncomingShare } from '../../src/services/incomingShare';
import { getDocumentAsync } from 'expo-document-picker';
import { jellyColors, radii, spacing } from '../../src/theme/tokens';
let paisaNotifications = null;
try { paisaNotifications = require('paisa-notifications'); } catch (e) { paisaNotifications = null; }

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const ICONS = {
  Food: '🍜', Groceries: '🛒', Transport: '🚌', Shopping: '🛍️', Subscriptions: '▶️', Bills: '🧾', Health: '💊',
  Rent: '🏠', Education: '📚', 'Personal Care': '✨', Entertainment: '🎬', Travel: '✈️', Salary: '💼', Miscellaneous: '🫧',
};
const DAY_NAMES = ['Today', 'Yesterday'];

function dayKey(d) { const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`; }
function dayLabel(key) {
  const today = dayKey(new Date());
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  if (key === today) return 'Today';
  if (key === dayKey(yest)) return 'Yesterday';
  try { return new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return key; }
}

export default function Transactions() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [txs, setTxs] = useState([]);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('expense');
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [draftSource, setDraftSource] = useState('manual');
  const [pendingCount, setPendingCount] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const shared = useIncomingShare();
  const sharedText = shared.sharedPayloads.find(p => p.shareType === 'text')?.value;
  const [pastedShare, setPastedShare] = useState('');

  function applySharedText(text) {
    setEditing(null);
    setMerchant(String(text || '').slice(0, 250));
    setDraftSource('shared');
    setAmount(String(text || '').match(/(?:₹|Rs\.?|INR)\s*([\d,.]+)/i)?.[1]?.replace(/,/g, '') || '');
  }

  async function refreshCount() {
    if (Platform.OS === 'web' || !paisaNotifications) return;
    try { setPendingCount(JSON.parse(await paisaNotifications.getPendingTransactions()).length); } catch {}
  }
  useEffect(() => {
    const timer = setTimeout(refreshCount, 0);
    const sub = paisaNotifications?.addListener?.(refreshCount);
    return () => { clearTimeout(timer); sub?.remove?.(); };
  }, []);

  async function load() {
    try {
      const t = await api.transactions(new URLSearchParams({ search, category: filter, from, to: to ? to + 'T23:59:59.999' : '' }).toString());
      setTxs(t.transactions || []);
    } catch (e) { Alert.alert('Error', e.message); }
  }
  useFocusEffect(useCallback(() => { load(); }, []));

  const grouped = useMemo(() => {
    const map = new Map();
    for (const t of txs) {
      const k = dayKey(t.occurred_at);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [txs]);

  async function add() {
    try {
      const data = { amount, type, merchant, category, source: draftSource };
      if (editing) await api.updateTransaction(editing, data); else await api.addTransaction(data);
      setEditing(null); setDraftSource('manual');
      setAmount(''); setMerchant(''); setCategory('');
      load();
    } catch (e) { Alert.alert('Error', e.message); }
  }

  async function remove(id) {
    try { await api.deleteTransaction(id); load(); } catch (e) { Alert.alert('Error', e.message); }
  }

  async function reviewDetected() {
    if (Platform.OS === 'web' || !paisaNotifications) { Alert.alert('Not available', 'Payment notification access requires the Android app.'); return; }
    try {
      const items = JSON.parse(await paisaNotifications.getPendingTransactions());
      if (!items.length) { Alert.alert('No pending', 'No detected entries are waiting.'); return; }
      const mapped = items.map(i => ({
        amount: i.amount, type: i.direction, merchant: i.merchant, payment_reference: i.reference,
        external_id: i.id || i.sourcePackage + ':' + i.detectedAt,
        occurred_at: new Date(i.detectedAt).toISOString(), source: 'notification', status: 'DETECTED',
      }));
      const confirmed = await new Promise(resolve => Alert.alert('Add detected entries to this account?', mapped.slice(0, 5).map(t => t.type + ' ₹' + t.amount + ' · ' + t.merchant).join('\n') + (mapped.length > 5 ? '\n…and ' + (mapped.length - 5) + ' more' : ''), [{ text: 'Cancel', onPress: () => resolve(false) }, { text: 'Add for review', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) }));
      if (!confirmed) return;
      await api.ingest(mapped);
      await paisaNotifications.acknowledge(mapped.map(t => t.external_id));
      refreshCount(); load();
      Alert.alert('Imported', `${items.length} detected transactions`);
    } catch (e) { Alert.alert('Error', e.message); }
  }

  const form = (
    <Card style={{ borderRadius: radii.xl, padding: wide ? 22 : 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
        <Heading size="h2">{editing ? 'Edit transaction' : 'Add transaction'}</Heading>
        {draftSource === 'shared' ? <Badge label="SHARED" tone="accent" /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
        <Chip label="Expense" active={type === 'expense'} onPress={() => setType('expense')} />
        <Chip label="Income" active={type === 'income'} onPress={() => setType('income')} />
        <Chip label="Refund" active={type === 'refund'} onPress={() => setType('refund')} />
      </View>
      <Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="0" />
      <Input label="Merchant" value={merchant} onChangeText={setMerchant} placeholder="Swiggy, Metro, Salary…" />
      <Input label="Category" value={category} onChangeText={setCategory} placeholder="Food, Transport…" />
      <Button title={editing ? 'Save changes' : 'Add transaction'} onPress={add} />
      {editing ? <Button title="Cancel edit" variant="secondary" onPress={() => { setEditing(null); setAmount(''); setMerchant(''); setCategory(''); setDraftSource('manual'); }} style={{ marginTop: 8 }} /> : null}
    </Card>
  );

  return (
    <Screen>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-end' : 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: spacing.lg }}>
        <View>
          <Badge label="JELLY 02 · SPEND" tone="danger" />
          <Heading size="display" style={{ marginTop: 8 }}>Every rupee, accounted for.</Heading>
          <Muted style={{ marginTop: 4 }}>Add, edit and review real transactions. No fake entries.</Muted>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button title={'Review detected (' + pendingCount + ')'} variant="secondary" onPress={reviewDetected} style={{ minHeight: 40, paddingVertical: 9 }} />
          <Button title={showFilters ? 'Hide filters' : 'Search & filters'} variant="secondary" onPress={() => setShowFilters(s => !s)} style={{ minHeight: 40, paddingVertical: 9 }} />
        </View>
      </View>

      {sharedText ? (
        <Card style={{ marginBottom: spacing.md, borderColor: jellyColors.spend.base }}>
          <Muted style={{ fontWeight: '700' }}>SHARED TEXT</Muted>
          <Text selectable style={{ color: theme.text, marginTop: 4 }}>{sharedText}</Text>
          <Button title="Use in a transaction" onPress={() => { applySharedText(sharedText); shared.clearSharedPayloads(); }} style={{ marginTop: 10 }} />
        </Card>
      ) : null}

      {Platform.OS === 'web' ? (
        <Card style={{ marginBottom: spacing.md, borderRadius: radii.xl }}>
          <Muted style={{ fontWeight: '700' }}>IMPORT TRANSACTION TEXT ON WEB</Muted>
          <Muted style={{ marginTop: 4, marginBottom: 8 }}>Receiving Android share payloads is not available in a browser. Paste text or pick a text file instead.</Muted>
          <Input label="Paste shared text" value={pastedShare} onChangeText={setPastedShare} placeholder="e.g. Paid ₹450 at Swiggy" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="Use pasted text" onPress={() => applySharedText(pastedShare)} disabled={!pastedShare.trim()} style={{ flex: 1 }} />
            <Button title="Import text file" variant="secondary" style={{ flex: 1 }} onPress={async () => {
              try {
                const result = await getDocumentAsync({ type: ['text/plain', 'text/*'], copyToCacheDirectory: true });
                if (result.canceled) return;
                const asset = result.assets[0];
                let text = '';
                if (asset.file) text = await asset.file.text();
                else { const res = await fetch(asset.uri); text = await res.text(); }
                setPastedShare(text);
              } catch (e) { Alert.alert('Import failed', e.message); }
            }} />
          </View>
        </Card>
      ) : null}

      {showFilters ? (
        <Card style={{ marginBottom: spacing.md, borderRadius: radii.xl }}>
          <Input label="Search merchant or notes" value={search} onChangeText={setSearch} placeholder="Search…" />
          <Input label="Filter category" value={filter} onChangeText={setFilter} placeholder="Food" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Input label="From (YYYY-MM-DD)" value={from} onChangeText={setFrom} style={{ flex: 1 }} />
            <Input label="Through (YYYY-MM-DD)" value={to} onChangeText={setTo} style={{ flex: 1 }} />
          </View>
          <Button title="Apply filters" onPress={load} />
        </Card>
      ) : null}

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg, alignItems: 'flex-start' }}>
        <View style={{ flex: wide ? 0.85 : undefined, width: '100%' }}>{form}</View>
        <View style={{ flex: wide ? 1.15 : undefined, width: '100%' }}>
          <SectionHeader title="Transactions" action="Refresh" onAction={load} />
          {grouped.length === 0 ? <EmptyState title="No transactions found" body="Add one on the left or adjust your filters." /> : grouped.map(([key, list]) => (
            <View key={key} style={{ marginBottom: spacing.lg }}>
              <Text style={{ color: theme.muted, fontWeight: '800', fontSize: 12, letterSpacing: 0.4, marginBottom: 6 }}>{dayLabel(key)}</Text>
              {list.map(t => (
                <Card key={t.id} style={{ marginBottom: 8, borderRadius: radii.lg, padding: 13 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 18 }}>{ICONS[t.category_name] || '🫧'}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }} numberOfLines={2}>{t.merchant || t.type}</Text>
                        <Muted>{t.category_name || 'Miscellaneous'} · {new Date(t.occurred_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Muted>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: t.type === 'expense' ? theme.danger : theme.success, fontWeight: '800', fontSize: 14 }}>{t.type === 'expense' ? '-' : '+'}{inr(t.amount)}</Text>
                      <Badge label={t.status} tone={t.status === 'USER_CONFIRMED' || t.status === 'VERIFIED' ? 'success' : 'warning'} style={{ marginTop: 4 }} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <Button title="Edit" variant="secondary" style={{ flex: 1, paddingVertical: 7, minHeight: 34 }} onPress={() => { setEditing(t.id); setAmount(String(t.amount)); setType(t.type); setMerchant(t.merchant || ''); setCategory(t.category_name || ''); setDraftSource('manual'); }} />
                    {['DETECTED', 'UNVERIFIED'].includes(t.status) ? <Button title="Confirm" style={{ flex: 1, paddingVertical: 7, minHeight: 34 }} onPress={async () => { try { await api.updateTransaction(t.id, { status: 'USER_CONFIRMED' }); await load(); } catch (e) { Alert.alert('Error', e.message); } }} /> : null}
                    <Button title="Delete" variant="danger" style={{ flex: 1, paddingVertical: 7, minHeight: 34 }} onPress={() => remove(t.id)} />
                  </View>
                </Card>
              ))}
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}
