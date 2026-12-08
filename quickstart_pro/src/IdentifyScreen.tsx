import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { analyzePhoto } from './photoAnalysis';
import { FaceTemplate, FaceError } from './faceSdk';
import { Thresholds } from './sdk';
import { Screen, Section, SourceButtons, Colors, styles, pickPhoto } from './ui';

interface Person {
  name: string;
  template: FaceTemplate;
}

export function IdentifyScreen() {
  const [enrolled, setEnrolled] = useState<Person[]>([]);
  const [enrollStatus, setEnrollStatus] = useState('');
  const [identifyStatus, setIdentifyStatus] = useState('');
  const [probe, setProbe] = useState<FaceTemplate | null>(null);
  const [probeFace, setProbeFace] = useState(false);

  async function analyze(uri: string, setStatus: (s: string) => void) {
    setStatus('Analyzing…');
    try {
      const a = await analyzePhoto(uri);
      setStatus(a.log);
      return a;
    } catch (e) {
      const err = e as FaceError;
      setStatus(`FaceError ${err.code}: ${err.message}`);
      return null;
    }
  }

  async function enroll(source: 'gallery' | 'camera') {
    const uri = await pickPhoto(source);
    if (!uri) return;
    const a = await analyze(uri, setEnrollStatus);
    if (a?.template) {
      const person = { name: `Person ${enrolled.length + 1}`, template: a.template };
      setEnrolled((prev) => [...prev, person]);
      setEnrollStatus((s) => s + `\n→ enrolled as ${person.name}`);
    }
  }

  async function identify(source: 'gallery' | 'camera') {
    const uri = await pickPhoto(source);
    if (!uri) return;
    const a = await analyze(uri, setIdentifyStatus);
    setProbe(a?.template ?? null);
    setProbeFace(!!a && a.faces.length === 1);
  }

  let verdict: React.ReactNode;
  if (!probeFace) {
    verdict = <Grey text="Waiting for a photo with one face" />;
  } else if (!probe) {
    verdict = <Grey text="No single face to identify" />;
  } else if (enrolled.length === 0) {
    verdict = <Grey text="No one enrolled yet" detail="Enroll at least one face in step 1." />;
  } else {
    const matches = enrolled
      .map((p) => ({ p, score: FaceTemplate.verify(probe, p.template) }))
      .sort((a, b) => b.score - a.score);
    const best = matches[0]!;
    const known = best.score >= Thresholds.match;
    const lines = matches
      .slice(0, 3)
      .map((m) => `verify(probe, ${m.p.name}) → ${m.score.toFixed(2)}`)
      .join('\n');
    verdict = (
      <>
        <Text style={{ fontSize: 22, fontWeight: '600', color: known ? Colors.live : Colors.spoof }}>
          {known ? best.p.name : 'Unknown person'}
        </Text>
        <Text style={[styles.code, { marginTop: 8 }]}>
          {`${lines}\nbest ${best.score.toFixed(2)} ${known ? '≥' : '<'} threshold ${Thresholds.match.toFixed(2)}\n${matches.length} templates compared`}
        </Text>
      </>
    );
  }

  return (
    <Screen>
      <Text style={{ color: Colors.mute, marginBottom: 16 }}>
        1:N is built on 1:1: the new face's template is compared with every enrolled template
        using FaceTemplate.verify, and the highest score wins.
      </Text>
      <Section title="1. Enroll faces">
        <Text style={{ fontWeight: '600', color: Colors.ink }}>
          {enrolled.length} {enrolled.length === 1 ? 'person' : 'people'} enrolled
        </Text>
        <Text style={[styles.code, { marginTop: 8 }]}>
          {enrollStatus || 'Add photos with one face each. Their templates are kept for the search.'}
        </Text>
        <View style={{ height: 12 }} />
        <SourceButtons onPick={enroll} />
      </Section>
      <Section title="2. Identify a photo">
        <Text style={styles.code}>{identifyStatus || 'Choose a photo to identify.'}</Text>
        <View style={{ height: 12 }} />
        <SourceButtons onPick={identify} />
      </Section>
      <Section title="1:N IDENTIFICATION">{verdict}</Section>
    </Screen>
  );
}

function Grey({ text, detail }: { text: string; detail?: string }) {
  return (
    <>
      <Text style={{ fontSize: 20, fontWeight: '600', color: Colors.mute }}>{text}</Text>
      {detail ? <Text style={{ marginTop: 8, color: Colors.mute }}>{detail}</Text> : null}
    </>
  );
}
