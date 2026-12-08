import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { analyzePhoto, PhotoAnalysis } from './photoAnalysis';
import { FaceTemplate, FaceError } from './faceSdk';
import { Thresholds } from './sdk';
import { Screen, Section, SourceButtons, Colors, styles, pickPhoto } from './ui';

interface Slot {
  analysis: PhotoAnalysis | null;
  status: string;
}

export function VerifyScreen() {
  const [slots, setSlots] = useState<Slot[]>([
    { analysis: null, status: '' },
    { analysis: null, status: '' },
  ]);

  const set = (i: number, slot: Slot) =>
    setSlots((prev) => prev.map((s, j) => (j === i ? slot : s)));

  async function pick(i: number, source: 'gallery' | 'camera') {
    const uri = await pickPhoto(source);
    if (!uri) return;
    set(i, { analysis: null, status: 'Analyzing…' });
    try {
      const analysis = await analyzePhoto(uri);
      set(i, { analysis, status: analysis.log });
    } catch (e) {
      const err = e as FaceError;
      set(i, { analysis: null, status: `FaceError ${err.code}: ${err.message}` });
    }
  }

  const t1 = slots[0]!.analysis?.template;
  const t2 = slots[1]!.analysis?.template;
  let verdict: React.ReactNode;
  if (!t1 || !t2) {
    verdict = (
      <>
        <Text style={{ fontSize: 20, fontWeight: '600', color: Colors.mute }}>
          Waiting for two faces
        </Text>
        <Text style={{ marginTop: 8, color: Colors.mute }}>
          Both photos need exactly one face. Then FaceTemplate.verify(template1, template2)
          compares them.
        </Text>
      </>
    );
  } else {
    const score = FaceTemplate.verify(t1, t2);
    const same = score >= Thresholds.match;
    const spoof = !slots[0]!.analysis!.isLive || !slots[1]!.analysis!.isLive;
    verdict = (
      <>
        <Text style={{ fontSize: 22, fontWeight: '600', color: same ? Colors.live : Colors.spoof }}>
          {same ? 'Same person' : 'Different people'}
        </Text>
        <Text style={[styles.code, { marginTop: 8 }]}>
          {`FaceTemplate.verify(template1, template2) → ${score.toFixed(2)}\n` +
            `${score.toFixed(2)} ${same ? '≥' : '<'} threshold ${Thresholds.match.toFixed(2)} (set by the app)` +
            (spoof ? '\nNote: at least one photo failed the liveness check.' : '')}
        </Text>
      </>
    );
  }

  return (
    <Screen>
      <Text style={{ color: Colors.mute, marginBottom: 16 }}>
        Choose a photo for each side. The app detects the face, checks liveness, extracts a
        template, and compares the two templates.
      </Text>
      {[0, 1].map((i) => (
        <Section key={i} title={`Photo ${i + 1}`}>
          <Text style={styles.code}>
            {slots[i]!.status || `Choose photo ${i + 1}.`}
          </Text>
          <View style={{ height: 12 }} />
          <SourceButtons onPick={(s) => pick(i, s)} />
        </Section>
      ))}
      <Section title="1:1 VERIFICATION">{verdict}</Section>
    </Screen>
  );
}
