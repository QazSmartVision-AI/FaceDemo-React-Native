import React, { useEffect, useState } from 'react';
import { Text, View, ActivityIndicator } from 'react-native';
import { analyze, FaceAnalysis } from './faceAnalysis';
import { getStore, Person } from './faceStore';
import { pickPhoto } from './pick';
import { Config } from './config';
import { Screen, Button, ScorePills, FaceThumb, AttributesCard, C, s } from './ui';

interface Candidate { person: Person; score: number; }

export function IdentifyScreen({ params, goBack }: { params: any; goBack: () => void }) {
  const [analysis, setAnalysis] = useState<FaceAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [enrolled, setEnrolled] = useState(0);

  useEffect(() => {
    (async () => {
      const picked = params.uri ? { uri: params.uri, mirror: !!params.mirror } : await pickPhoto(params.source);
      if (!picked) return goBack();
      try {
        const a = await analyze(picked.uri, picked.mirror);
        if (a.status !== 'ok')
          return setError(a.status === 'noFace' ? 'No face was found in this photo.' : `${a.faceCount} faces were found. Use a photo with exactly one face.`);
        const store = await getStore();
        const cands = a.template
          ? store.search(a.template, Config.topMatches).map((m) => ({ person: store.get(m.id)!, score: m.score })).filter((c) => c.person)
          : [];
        setEnrolled(store.size);
        setCandidates(cands);
        setAnalysis(a);
      } catch (e: any) {
        setError(e?.message ?? String(e));
      }
    })();
  }, []);

  if (error) return <Screen><Text style={{ color: C.spoof, fontSize: 16 }}>{error}</Text><View style={{ height: 16 }} /><Button label="Back" onPress={goBack} outline /></Screen>;
  if (!analysis) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator /></View>;

  const best = candidates[0];
  let title: string, color: string, subtitle: string, matchUri: string | undefined;
  if (!analysis.isLive) {
    title = 'Spoof detected'; color = C.spoof; subtitle = 'The liveness check failed, so the face was not identified.';
  } else if (enrolled === 0) {
    title = 'No one is enrolled yet'; color = C.ink; subtitle = 'Enroll a face first, then identify.';
  } else if (best && best.score >= Config.matchThreshold) {
    title = best.person.name; color = C.live;
    subtitle = `Match score ${best.score.toFixed(2)} (threshold ${Config.matchThreshold.toFixed(2)})`;
    matchUri = `data:image/jpeg;base64,${best.person.thumbnail}`;
  } else {
    title = 'Unknown person'; color = C.ink;
    subtitle = `No enrolled person scored above ${Config.matchThreshold.toFixed(2)}.`;
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-evenly' }}>
        <Labeled label="Photo"><FaceThumb uri={analysis.faceCropUri} /></Labeled>
        <Labeled label="Best match"><FaceThumb uri={matchUri} /></Labeled>
      </View>
      <Text style={{ fontSize: 24, fontWeight: '600', color, textAlign: 'center', marginTop: 16 }}>{title}</Text>
      <Text style={{ color: C.mute, textAlign: 'center', marginTop: 4 }}>{subtitle}</Text>
      <View style={{ height: 16 }} />
      <ScorePills liveness={analysis.liveness!} sharpness={analysis.sharpness!} />
      {analysis.attributes ? <View style={{ marginTop: 16 }}><AttributesCard a={analysis.attributes} mirrored={params.mirror} /></View> : null}
      {analysis.isLive && enrolled > 0 ? (
        <View style={[s.card, { marginTop: 16 }]}>
          <Text style={s.cardTitle}>Top matches · {enrolled} {enrolled === 1 ? 'person' : 'people'}</Text>
          {candidates.map((c) => (
            <View key={c.person.id} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 6 }}>
              <Text style={{ flex: 1, color: C.ink }}>{c.person.name}</Text>
              <View style={{ flex: 2, height: 8, backgroundColor: '#E0E2EC', borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 }}>
                <View style={{ width: `${Math.round(c.score * 100)}%`, height: 8, backgroundColor: c.score >= Config.matchThreshold ? C.live : '#8A9397' }} />
              </View>
              <Text style={{ width: 44, textAlign: 'right', color: C.ink }}>{c.score.toFixed(2)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ height: 20 }} />
      <Button label="Done" onPress={goBack} />
    </Screen>
  );
}

function Labeled({ label, children }: any) {
  return <View style={{ alignItems: 'center' }}>{children}<Text style={{ color: C.mute, marginTop: 6 }}>{label}</Text></View>;
}
