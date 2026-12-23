import React, { useEffect, useState } from 'react';
import { Text, View, TextInput, ActivityIndicator, Alert } from 'react-native';
import { analyze, FaceAnalysis } from './faceAnalysis';
import { getStore } from './faceStore';
import { randomName } from './names';
import { pickPhoto } from './pick';
import { Config } from './config';
import { Screen, Button, ScorePills, FaceThumb, AttributesCard, C, s } from './ui';
import { batchEnroll, BatchEnrollResults, EnrollOutcome } from './batch';

export function EnrollScreen({ params, goBack }: { params: any; goBack: () => void }) {
  const [analysis, setAnalysis] = useState<FaceAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [batch, setBatch] = useState<EnrollOutcome[] | null>(null);

  useEffect(() => {
    (async () => {
      const picked = params.uri ? { uri: params.uri, mirror: !!params.mirror } : await pickPhoto(params.source);
      if (!picked) return goBack();
      try {
        const a = await analyze(picked.uri, picked.mirror);
        if (a.status === 'noFace') return setError('No face was found in this photo.');
        if (a.status === 'multipleFaces') return setBatch(await batchEnroll(picked.uri, picked.mirror));
        const store = await getStore();
        const best = a.template ? store.search(a.template, 1)[0] : undefined;
        const similar = best && best.score >= Config.matchThreshold ? store.get(best.id) : undefined;
        setAnalysis(a);
        if (similar) {
          setHint(`This looks like ${similar.name} (score ${best!.score.toFixed(2)}). Saving under the same name adds this photo to them.`);
          setName(similar.name);
        } else {
          setName(randomName(store.list().map((p) => p.name)));
        }
      } catch (e: any) {
        setError(e?.message ?? String(e));
      }
    })();
  }, []);

  async function save() {
    if (!analysis?.templateBase64 || !analysis.faceCropUri || saving) return;
    if (!name.trim()) return;
    setSaving(true);
    try {
      const store = await getStore();
      const existing = !!store.findByName(name);
      const thumb = analysis.faceCropUri.replace(/^data:image\/jpeg;base64,/, '');
      const person = await store.enroll(name, analysis.templateBase64, thumb);
      Alert.alert('', existing ? `Added a photo for ${person.name}` : `${person.name} enrolled`);
      goBack();
    } catch (e: any) {
      setSaving(false);
      Alert.alert('', e?.message ?? String(e));
    }
  }

  if (batch) return <BatchEnrollResults outcomes={batch} onDone={goBack} />;
  if (error) return <Screen><Text style={{ color: C.spoof, fontSize: 16 }}>{error}</Text><View style={{ height: 16 }} /><Button label="Back" onPress={goBack} outline /></Screen>;
  if (!analysis) return <Centered><ActivityIndicator /><Text style={{ marginTop: 12, color: C.mute }}>Analyzing face…</Text></Centered>;

  return (
    <Screen>
      <View style={{ alignItems: 'center' }}><FaceThumb uri={analysis.faceCropUri} size={180} /></View>
      <View style={{ height: 16 }} />
      <ScorePills liveness={analysis.liveness!} sharpness={analysis.sharpness!} />
      {analysis.attributes ? <View style={{ marginTop: 16 }}><AttributesCard a={analysis.attributes} mirrored={params.mirror} /></View> : null}
      {hint ? <View style={[s.card, { backgroundColor: '#E7EEFB' }]}><Text style={{ color: C.ink }}>{hint}</Text></View> : null}
      <Text style={{ color: C.mute, marginTop: 8, marginBottom: 6 }}>Name</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Name" style={{ borderWidth: 1, borderColor: '#C3C7CF', borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: '#fff' }} />
      <View style={{ height: 16 }} />
      <Button label="Enroll" onPress={save} disabled={saving || !name.trim()} />
    </Screen>
  );
}

function Centered({ children }: any) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>{children}</View>;
}
