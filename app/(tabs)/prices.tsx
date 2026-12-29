import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { expectedPrice } from '../../src/core/estimate';
import { searchProducts } from '../../src/core/match';
import { useApp } from '../../src/store';
import { describePack, describeUnitPrice } from '../../src/ui/describe';
import { Button, Card, Field, Page, PriceLabel, Rule, styles, T } from '../../src/ui/kit';

export default function Prices() {
  const s = useApp();
  const router = useRouter();
  const [q, setQ] = useState('');
  const hits = q.trim() ? new Set(searchProducts(s, q).map(p => p.id)) : null;
  const rows = s.products
    .filter(p => !hits || hits.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(p => {
      const found = s.stores.map(st => ({ st, e: expectedPrice(s, p.id, st.id) })).filter(x => x.e);
      const latest = found.sort((a, b) => (a.e!.date < b.e!.date ? 1 : -1))[0];
      return { p, latest, count: found.length };
    });
  return (
    <Page>
      <Button label="Add a price" icon="add" onPress={() => router.push('/add-price')} />
      <Button quiet label="Import from photos" icon="camera-outline" onPress={() => router.push('/import')} />
      {s.products.length === 0
        ? <T>Prices you log appear here. Type, dictate, or enter them while you shop.</T>
        : <Field placeholder="Search products" value={q} onChangeText={setQ} />}
      {rows.length > 0 && (
        <Card pad={false}>
          {rows.map(({ p, latest, count }, i) => (
            <View key={p.id}>
              {i > 0 && <Rule />}
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
                style={[styles.row, { padding: 16, minHeight: 64 }]}>
                <View style={{ flex: 1 }}>
                  <T kind="strong">{p.name}</T>
                  <T kind="small">
                    {latest ? `${latest.st.name}, ${describePack(latest.e!)}${describeUnitPrice(latest.e!) ? `, ${describeUnitPrice(latest.e!)}` : ''}${count > 1 ? `, ${count} stores` : ''}` : 'No price yet'}
                  </T>
                </View>
                {latest && <PriceLabel cents={latest.e!.cents} />}
              </Pressable>
            </View>
          ))}
        </Card>
      )}
      {s.products.length > 0 && rows.length === 0 && <T>No product matches “{q}”.</T>}
    </Page>
  );
}
