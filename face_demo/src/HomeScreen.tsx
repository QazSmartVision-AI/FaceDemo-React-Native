import React, { useEffect, useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet, Alert, Image, useWindowDimensions } from 'react-native';
import { getSdk, isPro } from './sdk';
import { getStore } from './faceStore';
import { FaceError } from './faceSdk';
import { C } from './ui';

type Nav = (screen: string, params?: any) => void;

export function HomeScreen({ nav }: { nav: Nav }) {
  const [license, setLicense] = useState<{ ok: boolean; text: string }>({ ok: false, text: 'Checking…' });
  const [count, setCount] = useState(0);
  const { height } = useWindowDimensions();
  const tall = height >= 720;

  const refresh = () => {
    getSdk()
      .then(() => setLicense({ ok: true, text: 'Activated' }))
      .catch((e: FaceError) => setLicense({ ok: false, text: `Not activated · ${e.message}` }));
    getStore().then((st) => setCount(st.size));
  };
  useEffect(refresh, []);

  const chooseSource = (identify: boolean) => {
    Alert.alert(
      identify ? 'Identify face' : 'Enroll face',
      undefined,
      [
        identify
          ? { text: 'Live camera', onPress: () => nav('live') }
          : { text: 'Take a photo', onPress: () => nav(identify ? 'identify' : 'enroll', { source: 'camera' }) },
        { text: 'Choose from gallery', onPress: () => nav(identify ? 'identify' : 'enroll', { source: 'gallery' }) },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[st.header, { paddingTop: tall ? 14 : 12, paddingBottom: tall ? 18 : 16 }]}>
        <View style={st.brandRow}>
          <Image source={require('./qazsmartvision-logo.png')} style={st.logo} />
          <Text style={st.brand}>QazSmartVision.AI</Text>
        </View>
        <Text style={[st.title, { fontSize: tall ? 36 : 28 }]}>{isPro ? 'Face Demo Pro' : 'Face Demo'}</Text>
        <Text style={[st.tagline, { fontSize: tall ? 16 : 14, lineHeight: tall ? 22 : 20 }]}>
          {isPro
            ? 'On-device face recognition, liveness detection and face attributes'
            : 'On-device face recognition with liveness detection'}
        </Text>
      </View>
      <View style={{ padding: tall ? 20 : 16 }}>
        <Card tall={tall} icon="＋" title="Enroll face" subtitle="Add a person from a photo or the camera" onPress={() => chooseSource(false)} />
        <Card tall={tall} icon="⚲" title="Identify face" subtitle="Recognize a person live or from a photo" onPress={() => chooseSource(true)} />
        <Card tall={tall} icon="☰" title="Enrolled faces" subtitle={`${count} ${count === 1 ? 'person' : 'people'}`} onPress={() => nav('enrolled')} />
        <Card tall={tall} icon="▤" title="Quickstart" subtitle="Add the SDK, read a first result" onPress={() => nav('quickstart')} />
        <Card
          tall={tall}
          icon={license.ok ? '✓' : '!'}
          title="License"
          subtitle={license.text}
          subtitleColor={license.ok ? C.live : C.spoof}
          onPress={() => {}}
        />
      </View>
    </View>
  );
}

function Card({ icon, title, subtitle, subtitleColor, onPress, tall }: any) {
  return (
    <TouchableOpacity style={[st.card, { padding: tall ? 16 : 14, marginBottom: tall ? 10 : 8 }]} activeOpacity={0.8} onPress={onPress}>
      <View style={[st.icon, { width: tall ? 52 : 48, height: tall ? 52 : 48, marginRight: tall ? 16 : 14 }]}><Text style={{ fontSize: 20, color: C.primary }}>{icon}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={st.cardTitle}>{title}</Text>
        <Text style={[st.cardSub, subtitleColor && { color: subtitleColor }]}>{subtitle}</Text>
      </View>
      <Text style={{ color: C.mute, fontSize: 22 }}>›</Text>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  header: { backgroundColor: C.brandPrimary, padding: 24, paddingTop: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32 },
  brand: { color: '#fff', fontSize: 18, fontWeight: '700' },
  title: { color: '#fff', fontSize: 34, fontWeight: '700', marginTop: 12 },
  tagline: { color: C.brandAccent, fontSize: 15, marginTop: 6 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', elevation: 1 },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#E7EEFB', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  cardSub: { color: C.mute, marginTop: 2 },
});
