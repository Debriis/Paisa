import React, { useState } from 'react';
import { View, Text, Alert, Platform, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync } from 'expo-sharing';
import { api } from '../src/services/api';
import { Card, Heading, Muted, Button, Spacer, Screen, Badge, SectionHeader, EmptyState, Chip } from '../src/components/ui';
import { useTheme } from '../src/theme/ThemeContext';
import JellyMascot from '../src/components/JellyMascot';
import { jellyColors, radii, spacing } from '../src/theme/tokens';

const inr = (v) => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

export default function Records() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState([]);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(fn) { setBusy(true); try { await fn(); } catch (e) { Alert.alert('Records', e.message); } finally { setBusy(false); } }

  async function pick() {
    const result = await getDocumentAsync({ type: ['text/csv', 'application/pdf', 'application/vnd.ms-excel'], copyToCacheDirectory: true });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.size > 10 * 1024 * 1024) throw new Error('Choose a statement under 10 MB.');
    const body = new FormData();
    if (Platform.OS === 'web') {
      let file = asset.file;
      if (!file) {
        const res = await fetch(asset.uri);
        const blob = await res.blob();
        file = new File([blob], asset.name || 'statement', { type: asset.mimeType || blob.type });
      }
      body.append('file', file, asset.name);
    } else {
      body.append('file', { uri: asset.uri, type: asset.mimeType, name: asset.name });
    }
    const response = await api.uploadStatement(body);
    if (!response.rows?.length) throw new Error('No transaction rows found.');
    setRows(response.rows); setSelected(response.rows.map(() => true));
  }

  async function commit() {
    const result = await api.commitImport(rows.filter((_, i) => selected[i]));
    setRows([]);
    Alert.alert('Review complete', String(result.results.filter(r => !r.duplicate).length) + ' new transactions recorded');
  }

  async function exportFile() {
    const bytes = await api.exportXlsx();
    if (Platform.OS === 'web') {
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'PAISA-export.xlsx';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      const { File, Paths } = require('expo-file-system');
      const file = new File(Paths.cache, 'PAISA-export.xlsx');
      await file.write(new Uint8Array(bytes));
      await shareAsync(file.uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
  }

  return (
    <Screen contentStyle={{ maxWidth: 980 }}>
      <Button title="← Back" variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, minHeight: 38, marginBottom: spacing.md }} />
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'center', gap: 16, marginBottom: spacing.xl }}>
        <JellyMascot size={wide ? 130 : 104} color="insights" mood="happy" active={busy} />
        <View style={{ flex: 1, alignItems: wide ? 'flex-start' : 'center' }}>
          <Badge label="REPORTS & STATEMENTS" tone="primary" />
          <Heading size="display" style={{ marginTop: 8, textAlign: wide ? 'left' : 'center' }}>Bring your money records together.</Heading>
          <Muted style={{ marginTop: 6, textAlign: wide ? 'left' : 'center', fontSize: 14 }}>Import a PDF or CSV statement, review every row, and export your workbook.</Muted>
        </View>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, marginBottom: spacing.xl }}>
        <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.spend.base }}>
          <Muted style={{ fontWeight: '700' }}>STATEMENT IMPORT</Muted>
          <Heading size="h2" style={{ marginTop: 6 }}>PDF, CSV or Excel</Heading>
          <Muted style={{ marginTop: 4, marginBottom: 12 }}>Maximum file size is 10 MB. Imported rows are reviewed before they are added.</Muted>
          <Button title="Review a PDF or CSV statement" onPress={() => run(pick)} disabled={busy} />
        </Card>
        <Card style={{ flex: 1, borderRadius: radii.xl, borderTopWidth: 3, borderTopColor: jellyColors.save.base }}>
          <Muted style={{ fontWeight: '700' }}>EXCEL EXPORT</Muted>
          <Heading size="h2" style={{ marginTop: 6 }}>Your PAISA workbook</Heading>
          <Muted style={{ marginTop: 4, marginBottom: 12 }}>{Platform.OS === 'web' ? 'Downloads an .xlsx file in your browser.' : 'Creates a file and opens the Android share sheet.'}</Muted>
          <Button title={Platform.OS === 'web' ? 'Download Excel workbook' : 'Share Excel workbook'} variant="secondary" onPress={() => run(exportFile)} disabled={busy} />
        </Card>
      </View>

      <SectionHeader title="Reports" />
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
        {['Weekly', 'Monthly'].map(period => (
          <Chip key={period} label={period + ' report'} active={report?.period?.toLowerCase() === period.toLowerCase()} onPress={() => run(async () => { const data = await api['report' + period](); setReport(data.report || data); })} />
        ))}
      </View>
      {report ? (
        <Card style={{ borderRadius: radii.xl }}>
          <Badge label={(report.period || 'report').toUpperCase()} tone="accent" />
          <Heading size="h2" style={{ marginTop: 8 }}>{report.period} summary</Heading>
          <Muted style={{ marginTop: 4 }}>Income {inr(report.income)} · Expenses {inr(report.expense)}</Muted>
          <View style={{ marginTop: 12 }}>
            {(report.categories || []).map(c => (
              <View key={c.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                <Text style={{ color: theme.text, fontWeight: '600', fontSize: 13 }}>{c.name}</Text>
                <Text style={{ color: theme.textSoft, fontSize: 13, fontWeight: '700' }}>{inr(c.spent)}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : <Muted>Pick a weekly or monthly report to preview it here.</Muted>}

      <Spacer size="xl" />
      <SectionHeader title="Import review" />
      {rows.length === 0 ? <EmptyState title="No rows to review" body="Choose a statement above. Rows will appear here so you can include or exclude each one." /> : rows.map((r, i) => (
        <Card key={i} style={{ marginBottom: 8, borderRadius: radii.lg, padding: 13, opacity: selected[i] ? 1 : 0.55, borderColor: selected[i] ? theme.primary : theme.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{r.description || 'Imported row'}</Text>
              <Muted>{r.date} · Debit {r.debit || '—'} · Credit {r.credit || '—'}</Muted>
              <Muted>Balance {r.balance || '—'} · Ref {r.reference || '—'}</Muted>
            </View>
            <Button title={selected[i] ? 'Included' : 'Excluded'} variant={selected[i] ? 'primary' : 'secondary'} onPress={() => setSelected(s => s.map((v, n) => n === i ? !v : v))} style={{ minHeight: 36, paddingVertical: 7, paddingHorizontal: 10 }} />
          </View>
        </Card>
      ))}
      {!!rows.length && <Button title="Import selected rows" onPress={() => run(commit)} disabled={busy || !selected.some(Boolean)} style={{ marginTop: 8 }} />}
      {busy ? <Muted style={{ marginTop: 12, textAlign: 'center' }}>Working on your records…</Muted> : null}
      <Spacer />
    </Screen>
  );
}
