import React, { useEffect, useRef, useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet, AppState, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { analyze, type FaceAnalysis } from './faceAnalysis';
import { getStore, Person } from './faceStore';
import { Config } from './config';
import { LiveMatchResult, type LiveMatch } from './LiveMatchResult';
import { C, ScorePills, FaceThumb, AttributesCard } from './ui';
import { FaceAttributes } from './faceSdk';

// Live 1:N identification (iOS): VisionCamera frame processors need react-native-worklets-core,
// which isn't compatible with this RN version on iOS, so this screen captures the preview on a
// short loop (takeSnapshot) and runs the same pipeline. Android uses the real-time native camera
// view (LiveIdentifyScreen.android.tsx).
interface Result {
  title: string;
  color: string;
  detail: string;
  liveness: number;
  sharpness: number;
  matchUri?: string;
  attributes?: FaceAttributes;
}

export function LiveIdentifyScreen({ goBack }: { goBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { hasPermission, requestPermission } = useCameraPermission();
  const [front, setFront] = useState(true);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const device = useCameraDevice(front ? 'front' : 'back');
  const camera = useRef<Camera>(null);
  const [stopOnMatch, setStopOnMatch] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [match, setMatch] = useState<LiveMatch | null>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number; color: string } | null>(null);
  const [hint, setHint] = useState('Look at the camera');
  const holding = useRef(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!appActive || !hasPermission || !device || match) return;
    let cancelled = false;
    const id = setInterval(() => tick(() => cancelled), 500);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [appActive, hasPermission, device, match, stopOnMatch, front]);

  async function tick(isCancelled: () => boolean) {
    if (busy.current || holding.current || !camera.current || isCancelled()) return;
    busy.current = true;
    try {
      const photo = await camera.current.takeSnapshot({ quality: 85 });
      if (isCancelled()) return;
      const a = await analyze(photo.path, front);
      if (isCancelled() || holding.current) return;
      if (a.status !== 'ok') {
        setResult(null); setBox(null);
        setHint(a.status === 'noFace' ? 'Look at the camera' : 'Only one face at a time, please');
        return;
      }
      setHint('');
      const store = await getStore();
      if (isCancelled() || holding.current) return;
      const best = a.template ? store.search(a.template, 1)[0] : undefined;
      const person = best && best.score >= Config.matchThreshold ? store.get(best.id) : undefined;
      if (stopOnMatch && a.isLive && best && person) {
        holding.current = true;
        setMatch({
          cropUri: a.faceCropUri,
          person,
          score: best.score,
          liveness: a.liveness ?? 0,
          sharpness: a.sharpness ?? 0,
          attributes: a.attributes,
          mirrored: front,
        });
        return;
      }

      setResult(build(a, store.size, best?.score ?? 0, person));
      if (a.box && a.imageWidth && a.imageHeight) {
        const win = Dimensions.get('window');
        const sx = win.width / a.imageWidth;
        const sy = win.height / a.imageHeight;
        const color = !a.isLive ? '#FFB4AB' : person ? '#6DD58C' : '#A9D0F5';
        setBox({ x: a.box.left * sx, y: a.box.top * sy, w: (a.box.right - a.box.left) * sx, h: (a.box.bottom - a.box.top) * sy, color });
      }
    } catch {
      if (!isCancelled() && !holding.current) {
        setResult(null);
        setBox(null);
        setHint('Could not scan this frame. Retrying…');
      }
    } finally {
      busy.current = false;
    }
  }

  function build(a: FaceAnalysis, enrolled: number, bestScore: number, person?: Person): Result {
    const base = { liveness: a.liveness ?? 0, sharpness: a.sharpness ?? 0, attributes: a.attributes };
    if (!a.isLive) return { ...base, title: 'Spoof detected', color: '#FFB4AB', detail: 'The liveness check failed.' };
    if (enrolled === 0) return { ...base, title: 'No one is enrolled yet', color: '#fff', detail: 'Enroll a face first.' };
    if (person) return { ...base, title: person.name, color: '#6DD58C', detail: `Match score ${bestScore.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})`, matchUri: `data:image/jpeg;base64,${person.thumbnail}` };
    return { ...base, title: 'Unknown person', color: '#fff', detail: `Closest score ${bestScore.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})` };
  }

  function scanAgain() {
    holding.current = false;
    setMatch(null);
    setResult(null);
    setBox(null);
    setHint('Look at the camera');
  }

  if (match) return <LiveMatchResult match={match} scanAgain={scanAgain} goBack={goBack} />;

  if (!device || !hasPermission)
    return <View style={st.fill}><Text style={{ color: '#fff' }}>{hasPermission ? 'No camera' : 'Camera permission is needed.'}</Text></View>;

  return (
    <View style={st.fill}>
      <Camera ref={camera} style={StyleSheet.absoluteFill} device={device} isActive={appActive} photo={true} video={true} />
      {box ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, borderWidth: 3, borderColor: box.color, borderRadius: 12 }} />
      ) : null}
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
});
