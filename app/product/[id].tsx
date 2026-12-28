import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { removePrice, removeProduct, updateProduct } from '../../src/core/actions';
import { expectedPrice, history, priceChange } from '../../src/core/estimate';
import { formatMoney } from '../../src/core/text';
import { unitPrice } from '../../src/core/units';
import { update, useApp } from '../../src/store';
import { describeDate, describePack, describeUnitPrice } from '../../src/ui/describe';
import { Button, Card, ConfirmButton, Field, IconButton, Page, PriceLabel, Rule, styles, T } from '../../src/ui/kit';
import { useTheme } from '../../src/ui/theme';

export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useApp();
  const t = useTheme();
  const router = useRouter();
  const product = s.products.find(p => p.id === id);
  const [name, setName] = useState(product?.name ?? '');
  if (!product) return <Page><T>This product was deleted.</T></Page>;

  const current = s.stores.flatMap(store => {
    const e = expectedPrice(s, id, store.id);
    return e ? [{ store, e, u: unitPrice(e), change: priceChange(s, id, store.id) }] : [];
  });
  // A best-value mark needs every price to be in the same measure.
  const comparable = current.length > 1 && current.every(c => c.u && c.u.per === current[0].u?.per);
  const best = comparable ? current.reduce((a, b) => (b.u!.cents < a.u!.cents ? b : a)) : null;
  const all = history(s, id);
  return (
    <Page>
      <Stack.Screen options={{ title: product.name }} />
      {current.length > 0 && (
        <Card pad={false}>
          {current.map(({ store, e, change }, i) => (
            <View key={store.id}>
              {i > 0 && <Rule />}
              <View style={[styles.row, { padding: 16 }]}>
                <View style={{ flex: 1 }}>
                  <T kind="strong">{store.name}</T>
                  <T kind="small">{[describePack(e), !e.loose && describeUnitPrice(e), e.sale && 'sale price'].filter(Boolean).join(', ')}</T>
                  {best?.store.id === store.id && <T kind="small" color={t.down}>Best value per {best.u!.per === 'each' ? 'piece' : best.u!.per}</T>}
                  {change !== null && Math.abs(change) >= 1 && (
                    <T kind="small" color={change > 0 ? t.up : t.down}>
                      {change > 0 ? 'Up' : 'Down'} {Math.abs(change).toFixed(0)}% since last time
                    </T>
                  )}
                </View>
                <PriceLabel cents={e.cents} size={30} />
              </View>
            </View>
          ))}
        </Card>
      )}
      <Button label="Add a price" icon="add" onPress={() => router.push({ pathname: '/add-price', params: { name: product.name } })} />
      {all.length > 0 && <T kind="title">History</T>}
      {all.length > 0 && (
        <Card pad={false}>
          {all.map((e, i) => (
            <View key={e.id}>
              {i > 0 && <Rule />}
              <View style={[styles.row, { paddingLeft: 16, minHeight: 56 }]}>
                <View style={{ flex: 1 }}>
                  <T>{formatMoney(e.cents)} {describePack(e)}</T>
                  <T kind="small">{describeDate(e.date)}, {s.stores.find(x => x.id === e.storeId)?.name}{e.sale ? ', on sale' : ''}</T>
                </View>
                <IconButton icon="trash-outline" color={t.muted} label={`Delete price from ${describeDate(e.date)}`}
                  onPress={() => update(st => removePrice(st, e.id))} />
              </View>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <Field label="Name" value={name} onChangeText={setName} onBlur={() => {
          update(st => updateProduct(st, id, { name: name.trim() }));
        }} />
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>
            <T>Taxable</T>
            <T kind="small">Adds {s.taxRate}% to estimates</T>
          </View>
          <Switch accessibilityLabel="Taxable" value={product.taxable} trackColor={{ true: t.accent, false: t.line }}
            onValueChange={taxable => update(st => updateProduct(st, id, { taxable }))} />
        </View>
        <ConfirmButton label="Delete product" confirm="Delete it with its history?"
          onConfirm={() => { router.back(); update(st => removeProduct(st, id)); }} />
      </Card>
    </Page>
  );
}
