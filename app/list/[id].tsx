import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { addItems, addPrice, addProductToList, removeChecked, removeItem, removeList, updateItem, updateList } from '../../src/core/actions';
import { compareStores, type Estimate, type Line } from '../../src/core/estimate';
import { searchProducts } from '../../src/core/match';
import { parseItems } from '../../src/core/parse';
import { formatMoney, formatQty, parseMoney, parseNumber, today } from '../../src/core/text';
import type { Product, ShoppingList, Unit } from '../../src/core/types';
import { update, useApp } from '../../src/store';
import { describePack, describeQty } from '../../src/ui/describe';
import { Button, Card, Chip, Chips, ConfirmButton, Field, IconButton, Page, PriceLabel, Rule, styles, T, UnitPicker } from '../../src/ui/kit';
import { useTheme } from '../../src/ui/theme';

export default function ListPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useApp();
  const t = useTheme();
  const router = useRouter();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = s.lists.find(l => l.id === id);
  const [name, setName] = useState(list?.name ?? '');
  if (!list) return <Page><T>This list was deleted.</T></Page>;

  const cmp = compareStores(s, list);
  const chosen = cmp.stores.find(e => e.storeId === list.storeId) ?? cmp.mix;
  const best = cmp.stores.find(e => e.storeId === cmp.bestStoreId);
  const saving = best ? best.total - cmp.mix.total : 0;
  const storeName = (sid: string | null) => s.stores.find(x => x.id === sid)?.name ?? 'Cheapest mix';
  const add = () => { update(st => addItems(st, id, text)); setText(''); };

  // Suggest for the item being typed: the part after the last comma that is not a decimal comma.
  const cut = Math.max(text.search(/,(?!\d)[^,]*$/), text.lastIndexOf('\n')) + 1;
  const typing = parseItems(text.slice(cut))[0];
  const suggestions = !typing || typing.name.length < 2 ? [] : searchProducts(s, typing.name).slice(0, 4);
  const pick = (p: Product) => {
    update(st => addProductToList(addItems(st, id, text.slice(0, cut)), id, p.id, typing!.qty, typing!.unit));
    setText('');
  };
  const lines = [...chosen.lines].sort((a, b) => Number(a.item.checked) - Number(b.item.checked));
  const checked = list.items.filter(i => i.checked).length;

  return (
    <Page>
      <Stack.Screen options={{ title: list.name }} />
      {list.items.length > 0 && <Total e={chosen} name={storeName(list.storeId)} count={list.items.length} />}
      {list.items.length > 0 && s.stores.length > 0 && (
        <View style={{ gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {[cmp.mix, ...cmp.stores].map(e => (
              <StoreOption key={e.storeId ?? 'mix'} e={e} name={storeName(e.storeId)} on={e.storeId === list.storeId}
                best={!!e.storeId && e.storeId === cmp.bestStoreId}
                onPress={() => update(st => updateList(st, id, { storeId: e.storeId }))} />
            ))}
          </ScrollView>
          {saving >= 100 && <T kind="small">Splitting the trip would save about {formatMoney(saving)} over {storeName(cmp.bestStoreId)} alone.</T>}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <View style={[styles.row, { gap: 8 }]}>
          <Field placeholder="Milk, 2 kg potatoes, 3 yogurts" value={text} onChangeText={setText} submitBehavior="submit"
            onSubmitEditing={() => add()} returnKeyType="done" style={{ backgroundColor: t.surface }} />
          <Button label="Add" disabled={!text.trim()} onPress={() => add()} />
        </View>
        {suggestions.length > 0 && <Chips>{suggestions.map(p => <Chip key={p.id} label={p.name} onPress={() => pick(p)} />)}</Chips>}
      </View>
      {lines.length > 0 ? (
        <Card pad={false}>
          {lines.map((line, i) => {
            const product = s.products.find(p => p.id === line.item.productId)!;
            return (
              <View key={line.item.id}>
                {i > 0 && <Rule />}
                <Row line={line} product={product} list={list} open={open === line.item.id}
                  from={line.entry && (line.borrowed || !list.storeId) ? storeName(line.entry.storeId) : null}
                  toggle={() => setOpen(open === line.item.id ? null : line.item.id)} />
              </View>
            );
          })}
        </Card>
      ) : <T>Add what you need. Separate items with commas, or dictate with your keyboard’s microphone.</T>}
      {checked > 0 && <Button quiet label={`Clear ${checked} checked`} icon="checkmark-done" onPress={() => update(st => removeChecked(st, id))} />}
      <Card>
        <Field label="List name" value={name} onChangeText={setName}
          onBlur={() => name.trim() && update(st => updateList(st, id, { name: name.trim() }))} />
        <ConfirmButton label="Delete list" confirm="Tap again to delete"
          onConfirm={() => { router.back(); update(st => removeList(st, id)); }} />
      </Card>
    </Page>
  );
}

function Total({ e, name, count }: { e: Estimate; name: string; count: number }) {
  const t = useTheme();
  const notes = [
    e.tax > 0 && `includes ${formatMoney(e.tax)} tax`,
    e.borrowed > 0 && `${e.borrowed} priced from other stores`,
    e.unpriced > 0 && `${e.unpriced} of ${count} without a price`,
  ].filter(Boolean).join(', ');
  return (
    <View style={{ backgroundColor: t.label, borderRadius: 6, padding: 16 }}>
      <T kind="strong" color={t.onLabel}>{name}</T>
      <View style={{ marginLeft: -14 }}><PriceLabel cents={e.total} size={64} /></View>
      <T kind="small" color={t.onLabelMuted}>{notes ? `Estimate, ${notes}` : 'Estimate from your price history'}</T>
      {e.inBasket > 0 && <T kind="strong" color={t.onLabel}>{formatMoney(e.inBasket)} in the basket so far</T>}
    </View>
  );
}

function StoreOption({ e, name, on, best, onPress }: { e: Estimate; name: string; on: boolean; best: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ backgroundColor: t.surface, borderRadius: 8, borderWidth: 2, borderColor: on ? t.accent : t.surface, padding: 12, minWidth: 116 }}>
      <T kind="strong">{name}</T>
      <T>{e.total > 0 ? formatMoney(e.total) : 'No prices'}</T>
      <T kind="small" color={best ? t.down : undefined}>
        {best ? 'Cheapest store' : e.storeId ? `${e.known} of ${e.lines.length} known` : 'Several stores'}
      </T>
    </Pressable>
  );
}

function Row({ line, product, list, open, from, toggle }: {
  line: Line; product: Product; list: ShoppingList; open: boolean; from: string | null; toggle: () => void;
}) {
  const t = useTheme();
  const { item, cost, entry } = line;
  const detail = cost.ok
    ? [from, entry && describePack(entry) !== 'each' && describePack(entry), cost.rough && 'package size unknown'].filter(Boolean).join(', ')
    : cost.reason === 'needs-amount' ? 'Sold by weight. Tap to set an amount.' : 'No price yet. Tap to add one.';
  return (
    <View>
      <View style={[styles.row, { gap: 0, minHeight: 64, paddingRight: 16 }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }} accessibilityLabel={product.name}
          onPress={() => update(s => updateItem(s, list.id, item.id, { checked: !item.checked }))}
          style={{ width: 56, minHeight: 64, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={item.checked ? 'checkbox' : 'square-outline'} size={26} color={item.checked ? t.accent : t.muted} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={toggle}
          style={[styles.row, { flex: 1, minHeight: 64, paddingVertical: 10 }]}>
          <View style={{ flex: 1 }}>
            <T kind="strong" color={item.checked ? t.muted : undefined} style={item.checked && { textDecorationLine: 'line-through' }}>
              {`${product.name} ${describeQty(item)}`.trim()}
            </T>
            {detail !== '' && <T kind="small">{detail}</T>}
          </View>
          {cost.ok && <PriceLabel cents={cost.cents} />}
        </Pressable>
      </View>
      {open && <Editor line={line} product={product} list={list} done={toggle} />}
    </View>
  );
}

function Editor({ line, product, list, done }: { line: Line; product: Product; list: ShoppingList; done: () => void }) {
  const s = useApp();
  const router = useRouter();
  const { item, entry } = line;
  const [qty, setQty] = useState(formatQty(item.qty));
  const [price, setPrice] = useState('');
  const [storeId, setStoreId] = useState(list.storeId ?? entry?.storeId ?? s.stores[0]?.id ?? null);
  const patch = (p: { qty?: number; unit?: Unit | null }) => update(st => updateItem(st, list.id, item.id, p));
  const step = (d: number) => {
    const n = Math.max(item.unit ? 0.5 : 1, Math.round((item.qty + d) * 1000) / 1000);
    setQty(formatQty(n));
    patch({ qty: n });
  };
  const inc = item.unit === 'g' || item.unit === 'ml' ? 100 : item.unit && item.unit !== 'ct' ? 0.5 : 1;
  const cents = parseMoney(price);
  // The package is assumed unchanged since the last price at this store.
  const base = storeId ? s.prices.filter(p => p.productId === product.id && p.storeId === storeId).sort((a, b) => (a.date < b.date ? 1 : -1))[0] : undefined;
  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
      <View style={[styles.row, { gap: 4, alignItems: 'flex-end' }]}>
        <IconButton icon="remove-circle-outline" label="Less" onPress={() => step(-inc)} />
        <Field label="Quantity" value={qty} keyboardType="decimal-pad"
          onChangeText={v => { setQty(v); const n = parseNumber(v); if (n) patch({ qty: n }); }} />
        <IconButton icon="add-circle-outline" label="More" onPress={() => step(inc)} />
      </View>
      <UnitPicker value={item.unit} none="Packages" onChange={unit => patch({ unit })} />
      {s.stores.length > 0 && (
        <View style={{ gap: 8 }}>
          <Field label={base?.loose ? `Price today, per ${base.unit}` : base?.size ? `Price today, ${describePack(base)}` : 'Price today, per package'}
            value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder={base ? (base.cents / 100).toFixed(2) : '0.00'} />
          <Chips>{s.stores.map(x => <Chip key={x.id} label={x.name} on={x.id === storeId} onPress={() => setStoreId(x.id)} />)}</Chips>
          <Button label="Save price" disabled={!cents || !storeId} onPress={() => {
            update(st => addPrice(st, {
              name: product.name, storeId: storeId!, cents: cents!, date: today(), sale: false,
              size: base?.size ?? null, unit: base?.unit ?? null, loose: base?.loose ?? false,
            }));
            done();
          }} />
          <Button quiet label="Add with size or sale" onPress={() =>
            router.push({ pathname: '/add-price', params: { name: product.name, ...(storeId ? { storeId } : {}) } })} />
        </View>
      )}
      <View style={[styles.row, { gap: 8, flexWrap: 'wrap' }]}>
        <Button quiet label="Price history" onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })} />
        <Button danger label="Remove" onPress={() => update(st => removeItem(st, list.id, item.id))} />
      </View>
    </View>
  );
}
