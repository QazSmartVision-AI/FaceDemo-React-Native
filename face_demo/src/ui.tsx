import React from 'react';
import { Text, View, Image, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { FaceAttributes } from './faceSdk';
import { Config } from './config';

export const C = {
  brandPrimary: '#0A2A5C',
  brandBright: '#2F74E0',
  brandAccent: '#A9D0F5',
  primary: '#1F5FC9',
  live: '#1B7F3B',
  liveBg: '#D3F5DC',
  spoof: '#BA1A1A',
  spoofBg: '#FFDAD6',
  unknown: '#E39B00',
  ink: '#191C20',
  mute: '#44474E',
  card: '#FFFFFF',
  bg: '#F6F8FE',
  chip: '#E0E2EC',
};

export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ padding: 16 }}>
      {children}
    </ScrollView>
  );
}

export function Button({ label, onPress, outline, disabled, style }: any) {
  return (
    <TouchableOpacity
      onPress={disabled ? undefined : onPress}
      activeOpacity={0.8}
      style={[
        outline ? s.btnOutline : s.btn,
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Text style={outline ? s.btnOutlineText : s.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function LivenessPill({ score, onDark }: { score: number; onDark?: boolean }) {
  const live = score >= Config.livenessThreshold;
  return (
    <Pill
      text={`${live ? 'Live' : 'Spoof'} · ${score.toFixed(2)}`}
      color={onDark ? (live ? '#6DD58C' : '#FFB4AB') : live ? C.live : C.spoof}
      bg={onDark ? 'rgba(255,255,255,0.12)' : live ? C.liveBg : C.spoofBg}
    />
  );
}

export function SharpnessPill({ value, onDark }: { value: number; onDark?: boolean }) {
  return (
    <Pill
      text={`Sharpness · ${value.toFixed(0)}`}
      color={onDark ? '#fff' : C.mute}
      bg={onDark ? 'rgba(255,255,255,0.12)' : C.chip}
    />
  );
}

function Pill({ text, color, bg }: { text: string; color: string; bg: string }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{text}</Text>
    </View>
  );
}

export function ScorePills({ liveness, sharpness, onDark }: any) {
  return (
    <View style={s.pillRow}>
      <LivenessPill score={liveness} onDark={onDark} />
      <SharpnessPill value={sharpness} onDark={onDark} />
    </View>
  );
}

export function FaceThumb({ uri, size = 140, onDark }: { uri?: string; size?: number; onDark?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.14, overflow: 'hidden', backgroundColor: onDark ? 'rgba(255,255,255,0.15)' : C.chip, alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} /> : <Text style={{ fontSize: size * 0.4 }}>🙂</Text>}
    </View>
  );
}

const EMO = (e: string) => e[0]!.toUpperCase() + e.slice(1);

export function AttributesCard({ a, mirrored, onDark }: { a: FaceAttributes; mirrored?: boolean; onDark?: boolean }) {
  const leftOpen = mirrored ? a.isImageRightEyeOpen : a.isImageLeftEyeOpen;
  const rightOpen = mirrored ? a.isImageLeftEyeOpen : a.isImageRightEyeOpen;
  const yaw = mirrored ? -a.yaw : a.yaw;
  const roll = mirrored ? -a.roll : a.roll;
  const eyes = leftOpen && rightOpen ? 'Open' : !leftOpen && !rightOpen ? 'Closed' : leftOpen ? 'Right closed' : 'Left closed';
  const sgn = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))}°`;
  const items: [string, string][] = [
    ['Est. age', `${Math.round(a.ageYears)}`],
    ['Gender', EMO(a.gender)],
    ['Expression', EMO(a.emotion)],
    ['Mask', a.hasMask ? 'Worn' : 'None'],
    ['Eyewear', a.hasGlasses ? 'Glasses' : 'None'],
    ['Eyes', eyes],
  ];
  const labelColor = onDark ? 'rgba(255,255,255,0.78)' : C.mute;
  const valueColor = onDark ? '#fff' : C.ink;
  const body = (
    <>
      <View style={s.attrGrid}>
        {items.map(([l, v]) => (
          <View key={l} style={{ width: '33%', marginBottom: 10 }}>
            <Text style={{ fontSize: 12, color: labelColor }}>{l}</Text>
            <Text style={{ fontSize: 15, fontWeight: '600', color: valueColor }}>{v}</Text>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 12, color: labelColor }}>Head pose</Text>
      <Text style={{ fontSize: 15, fontWeight: '600', color: valueColor }}>
        {`Y ${sgn(yaw)}  P ${sgn(a.pitch)}  R ${sgn(roll)}`}
      </Text>
    </>
  );
  if (onDark) return <View style={{ marginTop: 12 }}>{body}</View>;
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>Face attributes</Text>
      {body}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 16, elevation: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: C.ink, marginBottom: 12 },
  btn: { backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  btnOutline: { borderWidth: 1, borderColor: C.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnOutlineText: { color: C.primary, fontWeight: '600' },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100 },
  pillRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' },
  attrGrid: { flexDirection: 'row', flexWrap: 'wrap' },
});
