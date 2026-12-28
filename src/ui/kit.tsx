import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMoney } from '../core/text';
import { UNITS, type Unit } from '../core/types';
import { PRICE_FONT, useTheme } from './theme';

export function T({ kind = 'body', color, style, ...p }: TextProps & { kind?: 'body' | 'strong' | 'small' | 'title'; color?: string }) {
  const t = useTheme();
  return <Text {...p} style={[styles[kind], { color: color ?? (kind === 'small' ? t.muted : t.ink) }, style]} />;
}

export function Page({ children }: { children: ReactNode }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: t.bg }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: bottom + 32, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
      {children}
    </ScrollView>
  );
}

export function Card({ children, pad = true }: { children: ReactNode; pad?: boolean }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.surface }, pad && { padding: 16, gap: 12 }]}>{children}</View>;
}
export function Rule() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: useTheme().line, marginLeft: 16 }} />;
}

/** The shelf label. Yellow is used only for prices. */
export function PriceLabel({ cents, size = 24 }: { cents: number; size?: number }) {
  const t = useTheme();
  const [d, c] = formatMoney(cents).slice(1).split('.');
  return (
    <View accessible accessibilityLabel={formatMoney(cents)}
      style={{ backgroundColor: t.label, borderRadius: 3, paddingHorizontal: size * 0.3, flexDirection: 'row', alignItems: 'flex-start' }}>
      <Text style={{ fontFamily: PRICE_FONT, color: t.onLabel, fontSize: size, lineHeight: size * 1.22 }}>${d}</Text>
      <Text style={{ fontFamily: PRICE_FONT, color: t.onLabel, fontSize: size * 0.56, lineHeight: size * 0.8, marginLeft: 1 }}>{c}</Text>
    </View>
  );
}

type Icon = keyof typeof Ionicons.glyphMap;
export function Button({ label, onPress, icon, quiet, disabled, danger }: {
  label: string; onPress: () => void; icon?: Icon; quiet?: boolean; disabled?: boolean; danger?: boolean;
}) {
  const t = useTheme();
  const fg = danger ? t.danger : quiet ? t.accent : t.onAccent;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: quiet || danger ? 'transparent' : t.accent, opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        borderWidth: quiet || danger ? 1 : 0, borderColor: t.line,
      }]}>
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <Text style={[styles.strong, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

/** First tap asks, second tap acts. */
export function ConfirmButton({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);
  return <Button danger icon="trash-outline" label={armed ? confirm : label} onPress={() => (armed ? onConfirm() : setArmed(true))} />;
}

export function IconButton({ icon, label, onPress, color }: { icon: Icon; label: string; onPress: () => void; color?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.5 : 1 }]}>
      <Ionicons name={icon} size={24} color={color ?? t.accent} />
    </Pressable>
  );
}

export function Field({ label, style, ...p }: TextInputProps & { label?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 4, flexShrink: 1, flexGrow: 1, minWidth: 0 }}>
      {label && <T kind="small">{label}</T>}
      <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={t.muted} {...p}
        style={[styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.bg }, style]} />
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={[styles.chip, { borderColor: on ? t.accent : t.line, backgroundColor: on ? t.accent : 'transparent' }]}>
      <Text style={[styles.body, { color: on ? t.onAccent : t.ink }]}>{label}</Text>
    </Pressable>
  );
}
export function Chips({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}
export function UnitPicker({ value, onChange, none }: { value: Unit | null; onChange: (u: Unit | null) => void; none: string }) {
  return (
    <Chips>
      <Chip label={none} on={value === null} onPress={() => onChange(null)} />
      {UNITS.map(u => <Chip key={u} label={u} on={value === u} onPress={() => onChange(u)} />)}
    </Chips>
  );
}

export const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 22 },
  strong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 19 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  card: { borderRadius: 10, overflow: 'hidden' },
  button: { minHeight: 48, borderRadius: 8, paddingHorizontal: 16, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  chip: { minHeight: 40, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
