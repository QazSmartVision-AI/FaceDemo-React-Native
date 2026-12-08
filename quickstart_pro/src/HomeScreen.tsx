import React, { useEffect, useState } from 'react';
import { Text, View, Image } from 'react-native';
import { getSdk, isPro } from './sdk';
import { FaceError } from './faceSdk';
import { Screen, Section, CodeBlock, Button, Colors, styles } from './ui';

export function HomeScreen({ onNavigate }: { onNavigate: (s: 'verify' | 'identify') => void }) {
  const [status, setStatus] = useState('Checking…');
  const [details, setDetails] = useState('');
  const [color, setColor] = useState<string>(Colors.mute);

  useEffect(() => {
    (async () => {
      try {
        const qsv = await getSdk();
        setStatus('Activated');
        setColor(Colors.live);
        setDetails(
          `QsvFace.create(license)\n→ license activated, models loaded (${
            qsv.edition === 'pro' ? 'Face SDK Pro' : 'Face SDK'
          })`
        );
      } catch (e) {
        const err = e as FaceError;
        setStatus('Not activated');
        setColor(Colors.spoof);
        setDetails(`QsvFace.create(license)\nthrows FaceError ${err.code}\n${err.message}`);
      }
    })();
  }, []);

  return (
    <Screen>
      <Image
        accessibilityLabel="QazSmartVision"
        source={require('./qazsmartvision-logo.png')}
        style={{ width: 40, height: 40, marginBottom: 12 }}
      />
      <Text style={{ color: Colors.mute, marginBottom: 12 }}>
        Shows the Face SDK calls step by step. Each screen lists every call it makes and what the
        SDK returned.
      </Text>
      <CodeBlock>{`qsv   = await QsvFace.create(license)
image = await FaceImage.fromFile(path)
faces = await qsv.detect(image)
live  = await qsv.checkLiveness(image, face)
t     = await qsv.extractTemplate(image, face)
score = FaceTemplate.verify(t1, t2)`}</CodeBlock>
      <View style={{ height: 16 }} />
      <Section title="LICENSE">
        <Text style={{ fontSize: 20, fontWeight: '600', color }}>{status}</Text>
        {details ? <Text style={[styles.code, { marginTop: 8 }]}>{details}</Text> : null}
      </Section>
      <NavCard
        title="1:1 Verification"
        summary="Compare two photos: are they the same person?"
        onPress={() => onNavigate('verify')}
      />
      <NavCard
        title="1:N Identification"
        summary="Enroll a few faces, then find who is in a new photo."
        onPress={() => onNavigate('identify')}
      />
    </Screen>
  );
}

function NavCard({ title, summary, onPress }: { title: string; summary: string; onPress: () => void }) {
  return (
    <View style={styles.card}>
      <Text style={{ fontSize: 17, fontWeight: '600', color: Colors.ink }}>{title}</Text>
      <Text style={{ color: Colors.mute, marginTop: 2, marginBottom: 12 }}>{summary}</Text>
      <Button label="Open" onPress={onPress} />
    </View>
  );
}
