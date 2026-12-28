import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addList } from '../../src/core/actions';
import { estimate } from '../../src/core/estimate';
import { getState, update, useApp } from '../../src/store';
import { Button, Card, Field, Page, PriceLabel, styles, T } from '../../src/ui/kit';

export default function Lists() {
  const s = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const create = () => {
    const [next, id] = addList(getState(), name);
    update(() => next);
    setName('');
    router.push({ pathname: '/list/[id]', params: { id } });
  };
  return (
    <Page>
      {s.stores.length === 0 && (
        <Card>
          <T kind="strong">Start with your stores</T>
          <T>Add the places where you shop. Then log a few prices, and your lists will get an estimate.</T>
          <Button label="Add stores" icon="storefront-outline" onPress={() => router.push('/stores')} />
        </Card>
      )}
      {s.lists.map(l => {
        const e = estimate(s, l, l.storeId);
        const store = s.stores.find(x => x.id === l.storeId)?.name ?? 'cheapest mix';
        const left = l.items.filter(i => !i.checked).length;
        return (
          <Pressable key={l.id} accessibilityRole="button"
            onPress={() => router.push({ pathname: '/list/[id]', params: { id: l.id } })}>
            <Card>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <View style={{ flex: 1 }}>
                  <T kind="title">{l.name}</T>
                  <T kind="small">
                    {l.items.length === 0 ? 'Empty' : `${left} of ${l.items.length} left to buy, ${store}`}
                  </T>
                </View>
                {e.total > 0 && <PriceLabel cents={e.total} size={30} />}
              </View>
            </Card>
          </Pressable>
        );
      })}
      <Card>
        <Field label="New list" placeholder="Groceries" value={name} onChangeText={setName} onSubmitEditing={create} returnKeyType="done" />
        <Button label="Create list" icon="add" onPress={create} />
      </Card>
    </Page>
  );
}
