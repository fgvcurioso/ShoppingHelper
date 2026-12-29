import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { applyImport, claudeInstructions, isDuplicate, parseImport, suggestFor, type ImportRow } from '../src/core/import';
import { matchStore } from '../src/core/match';
import { parseMoney, today } from '../src/core/text';
import { getState, update, useApp } from '../src/store';
import { describeDate, describePack, describeUnitPrice } from '../src/ui/describe';
import { Button, Card, Chip, Chips, Field, Page, PriceLabel, styles, T } from '../src/ui/kit';
import { useTheme } from '../src/ui/theme';

interface Edit { name?: string; price?: string; on?: boolean }

export default function ImportPrices() {
  const s = useApp();
  const router = useRouter();
  const [text, setText] = useState('');
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [message, setMessage] = useState('');
  const parsed = useMemo(() => parseImport(text, today()), [text]);

  const rows = parsed.map((p, i) => {
    const e = edits[i] ?? {};
    const cents = e.price === undefined ? p.cents : parseMoney(e.price) ?? 0;
    const row: ImportRow = { ...p, name: e.name ?? p.name, cents };
    const usable = !row.error && !!row.name.trim() && cents > 0;
    const duplicate = usable && isDuplicate(s, row);
    return { row, e, usable, duplicate, on: usable && (e.on ?? !duplicate) };
  });
  const chosen = rows.filter(r => r.on).map(r => r.row);
  const edit = (i: number, patch: Edit) => setEdits(all => ({ ...all, [i]: { ...all[i], ...patch } }));
  const replace = (v: string) => { setText(v); setEdits({}); setMessage(''); };

  return (
    <Page>
      <Card>
        <T kind="strong">1. Ask Claude to read your photos</T>
        <T>Paste these instructions into a Claude chat and attach your photos of labels, receipts or flyers.</T>
        <Button quiet icon="copy-outline" label="Copy instructions for Claude" onPress={async () => {
          await Clipboard.setStringAsync(claudeInstructions(getState(), today()));
          setMessage('Instructions copied.');
        }} />
        {message !== '' && <T kind="small" accessibilityLiveRegion="polite">{message}</T>}
      </Card>
      <Card>
        <T kind="strong">2. Paste the reply here</T>
        <Button icon="clipboard-outline" label="Paste" onPress={async () => {
          const v = await Clipboard.getStringAsync().catch(() => '');
          if (v) replace(v); else setMessage('Nothing to paste. Copy Claude’s reply first.');
        }} />
        <Field accessibilityLabel="Prices to import" multiline value={text} onChangeText={replace} autoCorrect={false} autoCapitalize="none"
          placeholder="date | store | product | size | price | notes" style={{ minHeight: 96, maxHeight: 200, paddingVertical: 12, textAlignVertical: 'top' }} />
        {text.trim() !== '' && rows.length === 0 && <T>No prices found. Each line needs this form: date | store | product | size | price.</T>}
      </Card>
      {rows.length > 0 && <T kind="title">3. Check the prices</T>}
      {rows.map((r, i) => (
        <Row key={i} {...r} newStore={!r.row.error && !matchStore(s, r.row.store)}
          suggestions={r.usable ? suggestFor(s, r.row.name) : []} edit={patch => edit(i, patch)} />
      ))}
      {rows.length > 0 && (
        <Button label={chosen.length === 1 ? 'Save 1 price' : `Save ${chosen.length} prices`} disabled={chosen.length === 0} onPress={() => {
          update(st => applyImport(st, chosen));
          router.back();
        }} />
      )}
    </Page>
  );
}

function Row({ row, e, on, usable, duplicate, newStore, suggestions, edit }: {
  row: ImportRow; e: Edit; on: boolean; usable: boolean; duplicate: boolean; newStore: boolean;
  suggestions: string[]; edit: (p: Edit) => void;
}) {
  const t = useTheme();
  if (row.error) {
    return (
      <Card>
        <T kind="strong" color={t.danger}>{row.error}</T>
        <T kind="small">{row.line}</T>
        <T kind="small">Correct this line in the box above, or leave it out.</T>
      </Card>
    );
  }
  const entry = { ...row, id: '', productId: '', storeId: '' };
  const details = [
    newStore ? `${row.store} (new store)` : row.store, describePack(entry), row.cents > 0 && describeUnitPrice(entry), describeDate(row.date), row.sale && 'on sale',
    row.taxable === true && 'taxable', row.taxable === false && 'no tax',
  ].filter(Boolean).join(', ');
  return (
    <Card>
      <View style={styles.row}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={`Import ${row.name}`} accessibilityState={{ checked: on, disabled: !usable }}
          disabled={!usable} onPress={() => edit({ on: !on })}
          style={{ width: 48, height: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={on ? 'checkbox' : 'square-outline'} size={26} color={on ? t.accent : t.muted} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T kind="strong">{row.name}</T>
          <T kind="small">{details}</T>
        </View>
        {row.cents > 0 && <PriceLabel cents={row.cents} />}
      </View>
      {row.unsure && <T kind="strong" color={t.danger}>Claude wasn’t sure about this one. Compare it with the photo.</T>}
      {duplicate && <T kind="small">You already saved this price.</T>}
      {(on || !usable) && (
        <View style={[styles.row, { alignItems: 'flex-end' }]}>
          <View style={{ flex: 2 }}><Field label="Product" value={row.name} onChangeText={name => edit({ name })} /></View>
          <View style={{ flex: 1 }}>
            <Field label={row.loose ? `Per ${row.unit}` : 'Price'} keyboardType="decimal-pad"
              value={e.price ?? (row.cents / 100).toFixed(2)} onChangeText={price => edit({ price })} />
          </View>
        </View>
      )}
      {on && suggestions.length > 0 && (
        <View style={{ gap: 6 }}>
          <T kind="small">Same as a product you already have?</T>
          <Chips>{suggestions.map(n => <Chip key={n} label={n} onPress={() => edit({ name: n })} />)}</Chips>
        </View>
      )}
    </Card>
  );
}
