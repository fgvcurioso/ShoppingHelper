import * as DocumentPicker from 'expo-document-picker';

export async function exportText(name: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  return r.canceled ? null : (r.assets[0].file?.text() ?? null);
}
