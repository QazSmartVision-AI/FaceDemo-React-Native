import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Config } from './config';
import type { FaceAttributes } from './faceSdk';
import type { Person } from './faceStore';
import { AttributesCard, Button, C, FaceThumb, ScorePills } from './ui';

export interface LiveMatch {
  cropUri?: string;
  person: Person;
  score: number;
  liveness: number;
  sharpness: number;
  attributes?: FaceAttributes;
  mirrored: boolean;
}

export function LiveMatchResult({
  match,
  scanAgain,
  goBack,
}: {
  match: LiveMatch;
  scanAgain: () => void;
  goBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[st.resultBar, { paddingTop: insets.top + 12 }]}>
        <Text style={st.resultBarTitle}>Person identified</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
          <Labeled label="Camera"><FaceThumb uri={match.cropUri} /></Labeled>
          <Labeled label="Enrolled"><FaceThumb uri={`data:image/jpeg;base64,${match.person.thumbnail}`} /></Labeled>
        </View>
        <Text style={{ fontSize: 24, fontWeight: '600', color: C.live, textAlign: 'center', marginTop: 16 }}>{match.person.name}</Text>
        <Text style={{ color: C.mute, textAlign: 'center', marginTop: 4 }}>
          {`Match score ${match.score.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})`}
        </Text>
        <View style={{ height: 16 }} />
        <ScorePills liveness={match.liveness} sharpness={match.sharpness} />
        {match.attributes ? <View style={{ marginTop: 16 }}><AttributesCard a={match.attributes} mirrored={match.mirrored} /></View> : null}
        <View style={{ height: 24 }} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Button label="Scan again" outline onPress={scanAgain} /></View>
          <View style={{ flex: 1 }}><Button label="Done" onPress={goBack} /></View>
        </View>
      </ScrollView>
    </View>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={{ alignItems: 'center' }}>{children}<Text style={{ color: C.mute, marginTop: 6 }}>{label}</Text></View>;
}

const st = StyleSheet.create({
  resultBar: { backgroundColor: C.brandPrimary, paddingBottom: 14, paddingHorizontal: 12 },
  resultBarTitle: { color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
});
