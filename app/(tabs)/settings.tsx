import { useState } from 'react';
import { parseBackup } from '../../src/core/actions';
import { today } from '../../src/core/text';
import type { AppState } from '../../src/core/types';
import { exportText, importText } from '../../src/platform/backup';
import { getState, update, useApp, useSaveFailed } from '../../src/store';
import { Button, Card, Field, Page, T } from '../../src/ui/kit';

const rate = (v: string) => (/^\d+([.,]\d+)?$/.test(v.trim()) ? parseFloat(v.replace(',', '.')) : null);

export default function Settings() {
  const s = useApp();
  const saveFailed = useSaveFailed();
  const [tax, setTax] = useState(String(s.taxRate));
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<AppState | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setMessage('');
    try { await fn(); } catch (e) { setMessage(e instanceof Error ? e.message : 'That did not work. Try again.'); }
  };
  const valid = rate(tax);
  return (
    <Page>
      {saveFailed && <Card><T kind="strong">Your last change could not be saved. Free some space on the phone, then try again.</T></Card>}
      <Card>
        <Field label="Sales tax, %" value={tax} keyboardType="decimal-pad" onChangeText={v => {
          setTax(v);
          const n = rate(v);
          if (n !== null && n <= 100) update(st => ({ ...st, taxRate: n }));
        }} />
        <T kind="small">
          {valid === null || valid > 100 ? 'Enter a number from 0 to 100.' : 'Quebec’s GST and QST together are 14.975%. Applied only to products you mark as taxable.'}
        </T>
      </Card>
      <Card>
        <T kind="strong">Backup</T>
        <T>Everything stays on this phone. Save a copy now and then so you don’t lose your price history.</T>
        <Button label="Save a backup" icon="download-outline"
          onPress={() => run(() => exportText(`pricebasket-${today()}.json`, JSON.stringify(getState(), null, 1)))} />
        <Button quiet label="Restore a backup" onPress={() => run(async () => {
          const text = await importText();
          if (text !== null) setPending(parseBackup(text));
        })} />
        {pending && (
          <>
            <T>This replaces what is on the phone with {pending.lists.length} lists and {pending.prices.length} prices.</T>
            <Button label="Replace my data" onPress={() => {
              update(() => pending);
              setTax(String(pending.taxRate));
              setPending(null);
              setMessage('Backup restored.');
            }} />
            <Button quiet label="Cancel" onPress={() => setPending(null)} />
          </>
        )}
        {message !== '' && <T>{message}</T>}
      </Card>
    </Page>
  );
}
