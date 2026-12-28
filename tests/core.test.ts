import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/core/actions';
import { compareStores, costOf, estimate, expectedPrice, priceChange } from '../src/core/estimate';
import { parseItems, parsePrice } from '../src/core/parse';
import { emptyState, type AppState, type PriceEntry } from '../src/core/types';

const stores = [{ id: 'm', name: 'Maxi' }, { id: 'c', name: 'Costco' }, { id: 's', name: 'Super C' }];
const pp = (t: string) => {
  const { name, cents, size, unit, loose, sale, storeId } = parsePrice(t, stores);
  return [name, cents, size, unit, loose, sale, storeId];
};

test('price lines', () => {
  assert.deepEqual(pp('milk 4 L 6.79 maxi'), ['Milk', 679, 4, 'L', false, false, 'm']);
  assert.deepEqual(pp('Milk 4 liters $6.79 at Costco'), ['Milk', 679, 4, 'L', false, false, 'c']);
  assert.deepEqual(pp('bananas 1.52/kg maxi'), ['Bananas', 152, 1, 'kg', true, false, 'm']);
  assert.deepEqual(pp('poulet 11,99 $ le kilo chez Super C'), ['Poulet', 1199, 1, 'kg', true, false, 's']);
  assert.deepEqual(pp('café moulu 930 g 14,99 $ en rabais chez Maxi'), ['Café moulu', 1499, 930, 'g', false, true, 'm']);
  assert.deepEqual(pp('huevos una docena 3,99 en Maxi'), ['Huevos', 399, 12, 'ct', false, false, 'm']);
  assert.deepEqual(pp('yogurt 2 for $5 on sale'), ['Yogurt', 250, null, null, false, true, null]);
  assert.deepEqual(pp('bread 4 dollars and 50 cents'), ['Bread', 450, null, null, false, false, null]);
  assert.deepEqual(pp('rice 8 kg 15'), ['Rice', 1500, 8, 'kg', false, false, null]);
  assert.deepEqual(pp('milk 2% 4L 6.79'), ['Milk 2%', 679, 4, 'L', false, false, null]);
  assert.deepEqual(pp('milk'), ['Milk', null, null, null, false, false, null]);
});

test('list lines', () => {
  assert.deepEqual(parseItems('2 kg potatoes, milk, 3 yogurts'), [
    { name: 'Potatoes', qty: 2, unit: 'kg' }, { name: 'Milk', qty: 1, unit: null }, { name: 'Yogurts', qty: 3, unit: null }]);
  assert.deepEqual(parseItems('1,5 kg de poulet; crème fraîche 500 ml, and mac and cheese'), [
    { name: 'Poulet', qty: 1.5, unit: 'kg' }, { name: 'Crème fraîche', qty: 500, unit: 'ml' }, { name: 'Mac and cheese', qty: 1, unit: null }]);
  assert.deepEqual(parseItems(' , \n'), []);
});

const e = (o: Partial<PriceEntry>): PriceEntry =>
  ({ id: 'x', productId: 'p', storeId: 'm', cents: 100, size: null, unit: null, loose: false, sale: false, date: '2026-01-01', ...o });

test('cost of an item', () => {
  assert.deepEqual(costOf({ qty: 3, unit: null }, e({ cents: 250 })), { ok: true, rough: false, cents: 750 });
  assert.deepEqual(costOf({ qty: 2, unit: 'lb' }, e({ cents: 1000, unit: 'kg', size: 1, loose: true })), { ok: true, rough: false, cents: 907 });
  assert.deepEqual(costOf({ qty: 5, unit: 'L' }, e({ cents: 600, unit: 'L', size: 4 })), { ok: true, rough: false, cents: 1200 });
  assert.deepEqual(costOf({ qty: 4000, unit: 'ml' }, e({ cents: 600, unit: 'L', size: 4 })), { ok: true, rough: false, cents: 600 });
  assert.equal(costOf({ qty: 3, unit: null }, e({ unit: 'kg', size: 1, loose: true })).ok, false);
  assert.deepEqual(costOf({ qty: 2, unit: 'kg' }, e({ cents: 400 })), { ok: true, rough: true, cents: 400 });
});

function sample(): { s: AppState; list: string } {
  let s = emptyState();
  s = { ...s, stores };
  const add = (name: string, storeId: string, cents: number, date = '2026-12-01', o = {}) => {
    s = A.addPrice(s, { name, storeId, cents, date, size: null, unit: null, loose: false, sale: false, ...o });
  };
  add('Milk', 'm', 700); add('Milk', 'c', 600);
  add('Bread', 'm', 300); add('Bread', 'c', 500);
  add('Soap', 'm', 1000);
  let list: string;
  [s, list] = A.addList(s, 'Week');
  s = A.addItems(s, list, 'milk, breads, soap, caviar');
  return { s, list };
}

test('estimate, borrowing, tax and comparison', () => {
  let { s, list } = sample();
  assert.equal(s.products.length, 4); // "breads" matched Bread
  s = A.updateProduct(s, A.findProduct(s, 'soap')!.id, { taxable: true });
  const l = s.lists.find(x => x.id === list)!;
  const m = estimate(s, l, 'm'), c = estimate(s, l, 'c');
  assert.deepEqual([m.subtotal, m.tax, m.total, m.known, m.borrowed, m.unpriced], [2000, 150, 2150, 3, 0, 1]);
  assert.deepEqual([c.total, c.known, c.borrowed, c.unpriced], [2250, 2, 1, 1]);
  const cmp = compareStores(s, l);
  assert.equal(cmp.bestStoreId, 'm');
  assert.equal(cmp.mix.total, 600 + 300 + 1150);
});

test('sales do not set the expected price', () => {
  let { s } = sample();
  const milk = A.findProduct(s, 'MILK')!.id;
  const base = { name: 'milk', storeId: 'm', size: null, unit: null, loose: false };
  s = A.addPrice(s, { ...base, cents: 400, sale: true, date: '2026-12-10' });
  assert.equal(expectedPrice(s, milk, 'm')!.cents, 700);
  s = A.addPrice(s, { ...base, cents: 770, sale: false, date: '2026-12-01' }); // same day, entered later
  assert.equal(expectedPrice(s, milk, 'm')!.cents, 770);
  assert.equal(Math.round(priceChange(s, milk, 'm')!), 10);
});

test('list edits and store removal', () => {
  let { s, list } = sample();
  s = A.addItems(s, list, '2 milk');
  const l = () => s.lists[0];
  assert.equal(l().items.length, 4);
  assert.equal(l().items[0].qty, 3);
  s = A.updateItem(s, list, l().items[0].id, { checked: true });
  s = A.removeChecked(s, list);
  assert.equal(l().items.length, 3);
  s = A.updateList(s, list, { storeId: 'm' });
  s = A.removeStore(s, 'm');
  assert.equal(l().storeId, null);
  assert.ok(s.prices.every(p => p.storeId !== 'm'));
  assert.equal(A.addStore(s, 'costco'), s);
});

test('backup round trip and rejection', () => {
  const { s } = sample();
  assert.deepEqual(A.parseBackup(JSON.stringify(s)), s);
  assert.throws(() => A.parseBackup('hello'));
  assert.throws(() => A.parseBackup('{"version":1}'));
  const broken = JSON.parse(JSON.stringify(s)); broken.prices[0].storeId = 'gone';
  assert.throws(() => A.parseBackup(JSON.stringify(broken)));
});
