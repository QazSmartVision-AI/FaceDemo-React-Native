import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C } from './ui';

/**
 * Quickstart: how to add the Face SDK, a first detection, liveness and comparison, the options and
 * the usual problems. The same steps as the other Face SDK demos, with the React Native calls.
 */
export function QuickstartScreen() {
  return (
    <ScrollView style={st.scroll} contentContainerStyle={st.body}>
      <Text style={st.intro}>
        Detect, check and compare faces on the device, in a photo or a camera frame.
      </Text>

      <Step number={1} title="Add the SDK">
        <Para>
          This app uses the react-native-qsvface-pro package, a local dependency in package.json. The
          package includes the Android AAR and the iOS XCFramework, and the models are inside them.
        </Para>
        <Para>
          The SDK checks the license when the engine is created, for this app's application ID or
          bundle identifier.
        </Para>
      </Step>

      <Step number={2} title="Create the engine">
        <Para>Create one QsvFace, reuse it, and let every screen share it.</Para>
        <Code>{`import { QsvFace, FaceImage } from 'react-native-qsvface-pro';

const qsv = await QsvFace.create(license);     // checks the license, loads the models
const image = await FaceImage.fromFile(path);  // a photo, scaled down for analysis`}</Code>
      </Step>

      <Step number={3} title="Detect and check a face">
        <Para>detect returns the faces, largest first. An empty list means no face was found.</Para>
        <Code>{`const faces = await qsv.detect(image);
if (faces.length === 0) return;
const face = faces[0];

const liveness = await qsv.checkLiveness(image, face);
const live = liveness.score >= 0.5;            // a live face scores high
const sharpness = face.sharpness;              // 0..100, higher is sharper`}</Code>
      </Step>

      <Step number={4} title="Extract a template and compare">
        <Para>A template is the face's features. Compare two templates for a 1:1 verification.</Para>
        <Code>{`const template = await qsv.extractTemplate(image, face);
const score = FaceTemplate.verify(enrolled, template);   // same person when score >= 0.80`}</Code>
      </Step>

      <Step number={5} title="Live camera">
        <Para>
          The QsvFaceCamera component runs the SDK on each preview frame. Its onFaces callback gives
          the face boxes and sharpness, and for a single face, the liveness and a template. Add the
          CAMERA permission and request it before mounting.
        </Para>
        <Code>{`<QsvFaceCamera
  handle={qsv.nativeHandle}
  active
  onFaces={({ faces }) => { /* draw boxes, compare templates */ }}
/>`}</Code>
      </Step>

      <Step number={6} title="Store a template">
        <Para>Save a template as base64 text and load it back later. Templates never leave the device.</Para>
        <Code>{`const saved = template.base64;
const restored = FaceTemplate.fromBase64(saved);`}</Code>
      </Step>

      <Step number={7} title="Face attributes (Face SDK Pro)">
        <Para>
          Head pose, estimated age, gender, mask, glasses, eye state and expression come from the same
          detected face.
        </Para>
        <Code>{`const attributes = await qsv.analyzeAttributes(image, face);
const yaw = attributes.yaw;                    // head pose, degrees
const age = Math.round(attributes.ageYears);`}</Code>
      </Step>

      <Step number={8} title="Thresholds">
        <Bullets items={[
          'Liveness (0.5): a live face scores at least this. Lower it only with care.',
          'Match (0.80): two templates of the same person score at least this.',
          'Sharpness (0..100): higher is sharper. Blurred photos match less reliably.',
        ]} />
      </Step>

      <Step number={9} title="Troubleshooting">
        <Bullets items={[
          'License error (FaceError): the license is missing, is for another application ID or bundle identifier, or has expired. The code says which: licenseInvalid, licenseAppMismatch or licenseExpired.',
          'Missing models or native library: check that the package is in package.json and that the app was rebuilt after installing it.',
          'No face found: use a photo where the face is larger and well lit.',
          'Low liveness: the face may be a photo or a screen, or the light is poor.',
          "The emulator's camera is a virtual scene; use a device for real faces.",
        ]} />
      </Step>
    </ScrollView>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <View style={st.step}>
      <View style={st.stepHeader}>
        <View style={st.badge}><Text style={st.badgeText}>{number}</Text></View>
        <Text style={st.stepTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Para({ children }: { children: React.ReactNode }) {
  return <Text style={st.para}>{children}</Text>;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((item) => (
        <Text key={item} style={st.bullet}>{'•  ' + item}</Text>
      ))}
    </View>
  );
}

function Code({ children }: { children: string }) {
  return (
    <ScrollView horizontal style={st.codeBox} showsHorizontalScrollIndicator={false}>
      <Text style={st.code}>{children}</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  body: { padding: 20, paddingBottom: 32 },
  intro: { color: C.mute, fontSize: 15, lineHeight: 21, marginBottom: 16 },
  step: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 16, elevation: 1 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  badge: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  badgeText: { color: '#fff', fontWeight: '700' },
  stepTitle: { flex: 1, color: C.ink, fontSize: 17, fontWeight: '700' },
  para: { color: C.ink, fontSize: 15, lineHeight: 21, marginVertical: 4 },
  bullet: { color: C.ink, fontSize: 14, lineHeight: 20, marginVertical: 3 },
  codeBox: { marginTop: 8, backgroundColor: C.bg, borderRadius: 10, borderWidth: 1, borderColor: C.chip, padding: 12 },
  code: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13, lineHeight: 19, color: C.ink },
});
