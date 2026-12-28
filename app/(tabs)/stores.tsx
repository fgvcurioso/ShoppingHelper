import { useState } from 'react';
import { View } from 'react-native';
import { addStore, removeStore, renameStore } from '../../src/core/actions';
import { nameKey } from '../../src/core/text';
import type { Store } from '../../src/core/types';
import { update, useApp } from '../../src/store';
import { Button, Card, Chip, Chips, ConfirmButton, Field, IconButton, Page, Rule, styles, T } from '../../src/ui/kit';

const COMMON = ['Maxi', 'Costco', 'IGA', 'Metro', 'Super C', 'Provigo', 'Walmart', 'Adonis'];

export default function Stores() {
  const s = useApp();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const has = (n: string) => s.stores.some(x => nameKey(x.name) === nameKey(n));
  const add = () => { update(st => addStore(st, name)); setName(''); };
  return (
    <Page>
      {s.stores.length > 0 && (
        <Card pad={false}>
          {s.stores.map((store, i) => {
            const n = s.prices.filter(p => p.storeId === store.id).length;
            return (
              <View key={store.id}>
                {i > 0 && <Rule />}
                <View style={[styles.row, { paddingLeft: 16, minHeight: 64 }]}>
                  <View style={{ flex: 1 }}>
                    <T kind="strong">{store.name}</T>
                    <T kind="small">{n === 1 ? '1 price' : `${n} prices`}</T>
                  </View>
                  <IconButton icon={editing === store.id ? 'close' : 'create-outline'} label={`Edit ${store.name}`}
                    onPress={() => setEditing(editing === store.id ? null : store.id)} />
                </View>
                {editing === store.id && <Editor store={store} prices={n} done={() => setEditing(null)} />}
              </View>
            );
          })}
        </Card>
      )}
      <Card>
        <Field label="Add a store" placeholder="Store name" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" />
        {has(name) && name.trim() !== '' && <T kind="small">You already have this store.</T>}
        <Button label="Add store" icon="add" disabled={!name.trim() || has(name)} onPress={add} />
        <Chips>
          {COMMON.filter(c => !has(c)).map(c => <Chip key={c} label={`+ ${c}`} onPress={() => update(st => addStore(st, c))} />)}
        </Chips>
      </Card>
    </Page>
  );
}

function Editor({ store, prices, done }: { store: Store; prices: number; done: () => void }) {
  const [name, setName] = useState(store.name);
  return (
    <View style={{ padding: 16, paddingTop: 0, gap: 12 }}>
      <Field label="Name" value={name} onChangeText={setName} />
      <Button label="Save name" disabled={!name.trim()} onPress={() => { update(s => renameStore(s, store.id, name)); done(); }} />
      <ConfirmButton label="Delete store" confirm={prices ? `Delete it and its ${prices} prices?` : 'Tap again to delete'}
        onConfirm={() => update(s => removeStore(s, store.id))} />
    </View>
  );
}
