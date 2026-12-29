import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { addPrice, addStore } from '../src/core/actions';
import { parsePrice } from '../src/core/parse';
import { formatMoney, formatQty, isDate, parseMoney, parseNumber, today } from '../src/core/text';
import type { Unit } from '../src/core/types';
import { update, useApp } from '../src/store';
import { Button, Card, Chip, Chips, Field, Page, styles, T, UnitPicker } from '../src/ui/kit';

export default function AddPrice() {
  const s = useApp();
  const p = useLocalSearchParams<{ name?: string; storeId?: string }>();
  const [quick, setQuick] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [name, setName] = useState(p.name ?? '');
  const [price, setPrice] = useState('');
  const [size, setSize] = useState('');
  const [unit, setUnit] = useState<Unit | null>(null);
  const [loose, setLoose] = useState(false);
  const [sale, setSale] = useState(false);
  const [storeId, setStoreId] = useState<string | null>(p.storeId ?? (s.stores.length === 1 ? s.stores[0].id : null));
  const [date, setDate] = useState(today());
  const [newStore, setNewStore] = useState('');
  const [saved, setSaved] = useState('');

  // What the form held when the shortcut got focus. The line only replaces what it mentions.
  const before = useRef({ name, price, size, unit, loose, sale, storeId });
  const onQuick = (text: string) => {
    setQuick(text);
    setSaved('');
    const r = parsePrice(text, s.stores);
    const b = before.current;
    setName(r.name || b.name);
    setPrice(r.cents ? (r.cents / 100).toFixed(2) : b.price);
    setSize(r.unit ? (r.size && !r.loose ? formatQty(r.size) : '') : b.size);
    setUnit(r.unit ?? b.unit);
    setLoose(r.unit ? r.loose : b.loose);
    setSale(r.sale || b.sale);
    setStoreId(r.storeId ?? b.storeId);
  };
  const cents = parseMoney(price);
  const sizeValue = parseNumber(size);
  const store = s.stores.find(x => x.id === storeId);
  const missing = [
    !name.trim() && 'a product', !cents && 'a price', !store && 'a store',
    unit && !loose && !sizeValue && 'a package size', !isDate(date) && 'a valid date',
  ].filter(Boolean).join(', ');

  const onSave = () => {
    if (missing || !cents || !store) return;
    update(st => addPrice(st, {
      name, storeId: store.id, cents, sale, date, unit, loose: loose && !!unit,
      size: unit ? (loose ? 1 : sizeValue) : null,
    }));
    setSaved(`Saved ${name.trim()}, ${formatMoney(cents)} at ${store.name}. Ready for the next one.`);
    before.current = { name: '', price: '', size: '', unit: null, loose: false, sale: false, storeId };
    setQuick(''); setName(''); setPrice(''); setSize(''); setUnit(null); setLoose(false); setSale(false);
  };
  return (
    <Page>
      {quickOpen ? (
        <Card>
          <Field label="Everything in one line" placeholder="Milk 4 L 6.79 at Maxi" value={quick} onChangeText={onQuick} autoFocus
            onFocus={() => { if (!quick) before.current = { name, price, size, unit, loose, sale, storeId }; }}
            autoCorrect={false} onSubmitEditing={onSave} returnKeyType="done" />
          <T kind="small">This fills in the form below. To speak, tap the microphone on your keyboard.</T>
        </Card>
      ) : <Button quiet icon="mic-outline" label="Say or type it in one line" onPress={() => setQuickOpen(true)} />}
      {saved !== '' && <T kind="strong" accessibilityLiveRegion="polite">{saved}</T>}
      <Card>
        <Field label="Product" value={name} onChangeText={setName} />
        <Field label={loose && unit ? `Price per ${unit}` : 'Price'} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00" />
        <View style={{ gap: 6 }}>
          <T kind="small">Store</T>
          <Chips>{s.stores.map(x => <Chip key={x.id} label={x.name} on={x.id === storeId} onPress={() => setStoreId(x.id)} />)}</Chips>
          {s.stores.length === 0 && (
            <View style={[styles.row, { alignItems: 'flex-end' }]}>
              <Field placeholder="Store name" value={newStore} onChangeText={setNewStore} />
              <Button quiet label="Add" disabled={!newStore.trim()} onPress={() => update(st => {
                const next = addStore(st, newStore);
                setStoreId(next.stores[next.stores.length - 1]?.id ?? null);
                return next;
              })} />
            </View>
          )}
        </View>
        <View style={{ gap: 6 }}>
          <T kind="small">Package size (lets you compare a big pack with a small one)</T>
          {unit && !loose && <Field value={size} onChangeText={setSize} keyboardType="decimal-pad" placeholder={`How many ${unit}`} />}
          <UnitPicker value={unit} none="No size" onChange={u => { setUnit(u); if (!u) setLoose(false); }} />
        </View>
        <Chips>
          {unit && unit !== 'ct' && <Chip label={`Sold per ${unit}`} on={loose} onPress={() => setLoose(!loose)} />}
          <Chip label="On sale" on={sale} onPress={() => setSale(!sale)} />
        </Chips>
        <Field label="Date (year-month-day)" value={date} onChangeText={setDate} />
        {missing !== '' && (name !== '' || price !== '') && <T kind="small">Still needs {missing}.</T>}
        <Button label="Save price" disabled={missing !== ''} onPress={onSave} />
      </Card>
    </Page>
  );
}
