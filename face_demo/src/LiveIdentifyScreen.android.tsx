import React, { useEffect, useRef, useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet, Dimensions, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QsvFaceCamera, FaceTemplate, type QsvFaceEvent, type FaceAttributes } from './faceSdk';
import { getSdk } from './sdk';
import { getStore, Person } from './faceStore';
import { Config } from './config';
import { LiveMatchResult, type LiveMatch } from './LiveMatchResult';
import { C, ScorePills, FaceThumb, AttributesCard } from './ui';

// Live 1:N identification using the native QsvFaceCamera view: the preview and face detection
// run natively per frame (real-time); JS draws the boxes from onFaces and does the matching.
interface Result {
  title: string;
  color: string;
  detail: string;
  liveness: number;
  sharpness: number;
  matchUri?: string;
  attributes?: FaceAttributes;
}

interface Box { x: number; y: number; w: number; h: number; color: string; }

export function LiveIdentifyScreen({ goBack }: { goBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [handle, setHandle] = useState<number | null>(null);
  const [granted, setGranted] = useState(Platform.OS === 'ios');
  const [front, setFront] = useState(true);
  const [stopOnMatch, setStopOnMatch] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [match, setMatch] = useState<LiveMatch | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [hint, setHint] = useState('Look at the camera');
  const holding = useRef(false);
  const busy = useRef(false);

  useEffect(() => {
    getSdk().then((qsv) => setHandle(qsv.nativeHandle)).catch(() => {});
    if (Platform.OS === 'android') {
      PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA).then((r) =>
        setGranted(r === PermissionsAndroid.RESULTS.GRANTED)
      );
    }
  }, []);

  async function onFaces(e: QsvFaceEvent) {
    // Draw boxes immediately (cheap); run matching only when a single face has a template.
    const win = Dimensions.get('window');
    const scale = Math.max(win.width / e.frameWidth, win.height / e.frameHeight);
    const dx = (win.width - e.frameWidth * scale) / 2;
    const dy = (win.height - e.frameHeight * scale) / 2;
    const toScreen = (f: any, color: string): Box => {
      let left = f.left * scale + dx;
      const right = f.right * scale + dx;
      if (e.mirrored) { const l = win.width - right; left = l; }
      return { x: left, y: f.top * scale + dy, w: (f.right - f.left) * scale, h: (f.bottom - f.top) * scale, color };
    };

    if (holding.current) return;
    const one = e.faces.length === 1 ? e.faces[0] : undefined;
    if (!one || one.template == null) {
      setBoxes(e.faces.map((f) => toScreen(f, C.brandAccent)));
      setResult(null);
      setHint(e.faces.length === 0 ? 'Look at the camera' : 'Only one face at a time, please');
      return;
    }
    setHint('');
    if (busy.current) { return; }
    busy.current = true;
    try {
      const live = (one.liveness ?? 0) >= Config.livenessThreshold;
      const store = await getStore();
      const best = store.search(FaceTemplate.fromBase64(one.template), 1)[0];
      const person = best && best.score >= Config.matchThreshold ? store.get(best.id) : undefined;
      const color = !live ? '#FFB4AB' : person ? '#6DD58C' : '#A9D0F5';
      setBoxes([toScreen(one, color)]);
      if (stopOnMatch && live && person) {
        // Stop analysis and show the full result screen, like the photo Identify flow.
        holding.current = true;
        setResult(null);
        setMatch({
          cropUri: one.crop,
          person,
          score: best?.score ?? 0,
          liveness: one.liveness ?? 0,
          sharpness: one.sharpness,
          attributes: one.attributes as FaceAttributes | undefined,
          mirrored: front,
        });
      } else {
        setResult(build(one, store.size, best?.score ?? 0, person, live));
      }
    } finally {
      busy.current = false;
    }
  }

  function build(f: any, enrolled: number, bestScore: number, person: Person | undefined, live: boolean): Result {
    const base = { liveness: f.liveness ?? 0, sharpness: f.sharpness, attributes: f.attributes as FaceAttributes | undefined };
    if (!live) return { ...base, title: 'Spoof detected', color: '#FFB4AB', detail: 'The liveness check failed.' };
    if (enrolled === 0) return { ...base, title: 'No one is enrolled yet', color: '#fff', detail: 'Enroll a face first.' };
    if (person) return { ...base, title: person.name, color: '#6DD58C', detail: `Match score ${bestScore.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})`, matchUri: `data:image/jpeg;base64,${person.thumbnail}` };
    return { ...base, title: 'Unknown person', color: '#fff', detail: `Closest score ${bestScore.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})` };
  }

  function scanAgain() { holding.current = false; setResult(null); setMatch(null); setBoxes([]); setHint('Look at the camera'); }

  if (handle == null || !granted)
    return <View style={st.fill}><Text style={{ color: '#fff' }}>{granted ? 'Starting…' : 'Camera permission is needed.'}</Text></View>;

  if (match) return <LiveMatchResult match={match} scanAgain={scanAgain} goBack={goBack} />;

  return (
    <View style={st.fill}>
      <QsvFaceCamera
        style={StyleSheet.absoluteFill}
        handle={handle}
        lensFacing={front ? 'front' : 'back'}
        active={!holding.current}
        onFaces={onFaces}
      />
      {boxes.map((b, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderWidth: 3, borderColor: b.color, borderRadius: 12 }} />
      ))}
      <View style={[st.topBar, { top: insets.top + 8 }]}>
        <Glass label="✕" onPress={goBack} />
        <View style={st.modeToggle}>
          <Mode label="Real-time" active={!stopOnMatch} onPress={() => { setStopOnMatch(false); scanAgain(); }} />
          <Mode label="Stop on match" active={stopOnMatch} onPress={() => setStopOnMatch(true)} />
        </View>
        <Glass label="⟲" onPress={() => { setFront((f) => !f); scanAgain(); }} />
      </View>
      {hint ? <View style={[st.hintWrap, { top: insets.top + 64 }]}><Text style={st.hint}>{hint}</Text></View> : null}
      <View style={{ flex: 1 }} />
      {result ? (
        <View style={[st.panel, { marginBottom: insets.bottom + 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FaceThumb uri={result.matchUri} size={56} onDark />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: result.color, fontSize: 20, fontWeight: '700' }}>{result.title}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 13 }}>{result.detail}</Text>
            </View>
          </View>
          <View style={{ height: 12 }} />
          <ScorePills liveness={result.liveness} sharpness={result.sharpness} onDark />
          {result.attributes ? <AttributesCard a={result.attributes} mirrored={front} onDark /> : null}
          {stopOnMatch && holding.current ? (
            <TouchableOpacity style={st.scanAgain} onPress={scanAgain}><Text style={{ color: '#fff', fontWeight: '600' }}>Scan again</Text></TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Glass({ label, onPress }: any) {
  return <TouchableOpacity style={st.glass} onPress={onPress}><Text style={{ color: '#fff', fontSize: 18 }}>{label}</Text></TouchableOpacity>;
}
function Mode({ label, active, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={[st.mode, active && { backgroundColor: '#fff' }]}>
      <Text style={{ color: active ? C.brandPrimary : '#fff', fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  topBar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, zIndex: 10 },
  glass: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  modeToggle: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 100, padding: 3 },
  mode: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100 },
  hintWrap: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 100 },
  hint: { color: '#fff', fontSize: 15 },
  panel: { marginHorizontal: 12, marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: 'rgba(16,20,24,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  scanAgain: { marginTop: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
});
