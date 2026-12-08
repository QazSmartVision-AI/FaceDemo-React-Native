import React from 'react';
import { Text, View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';

export const Colors = {
  primary: '#1F5FC9',
  live: '#1B7F3B',
  spoof: '#BA1A1A',
  ink: '#191C20',
  mute: '#44474E',
  card: '#FFFFFF',
  bg: '#F6F8FE',
  codeBg: '#ECEFF6',
};

/** Pick a photo from gallery or camera; returns its uri or null. */
export async function pickPhoto(source: 'gallery' | 'camera'): Promise<string | null> {
  const opts = { mediaType: 'photo' as const, includeBase64: false };
  const r =
    source === 'camera'
      ? await launchCamera({ ...opts, cameraType: 'front' })
      : await launchImageLibrary(opts);
  return r.assets?.[0]?.uri ?? null;
}

export function CodeBlock({ children }: { children: string }) {
  return (
    <View style={styles.codeBlock}>
      <Text style={styles.code}>{children}</Text>
    </View>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function SourceButtons({ onPick }: { onPick: (s: 'gallery' | 'camera') => void }) {
  return (
    <View style={styles.row}>
      <Button label="Gallery" onPress={() => onPick('gallery')} outline style={{ flex: 1 }} />
      <View style={{ width: 12 }} />
      <Button label="Camera" onPress={() => onPick('camera')} outline style={{ flex: 1 }} />
    </View>
  );
}

export function Button({
  label,
  onPress,
  outline,
  style,
}: {
  label: string;
  onPress: () => void;
  outline?: boolean;
  style?: object;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[outline ? styles.btnOutline : styles.btn, style]}
    >
      <Text style={outline ? styles.btnOutlineText : styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Screen({ children }: { children: React.ReactNode }) {
  return <ScrollView style={{ backgroundColor: Colors.bg }} contentContainerStyle={styles.screen}>{children}</ScrollView>;
}

export const styles = StyleSheet.create({
  screen: { padding: 16 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: Colors.ink, marginBottom: 10 },
  codeBlock: { backgroundColor: Colors.codeBg, borderRadius: 8, padding: 12 },
  code: { fontFamily: 'monospace', fontSize: 12.5, color: Colors.ink, lineHeight: 18 },
  row: { flexDirection: 'row' },
  btn: { backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnOutline: {
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnOutlineText: { color: Colors.primary, fontWeight: '600' },
});
