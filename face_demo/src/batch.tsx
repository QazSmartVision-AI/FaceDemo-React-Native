import React from 'react';
import { Text, View } from 'react-native';
import { getSdk } from './sdk';
import { Config } from './config';
import { FaceImage } from './faceSdk';
import { getStore } from './faceStore';
import { randomName } from './names';
import { square } from './faceAnalysis';
import { Screen, Button, FaceThumb, C, s } from './ui';

/** The result for one face in a photo with several faces (enroll). */
export interface EnrollOutcome {
  crop: string; // data: URI of the face crop
  name: string;
  added: boolean; // true when the face matched an enrolled person and was added to them
  score?: number;
  photoCount: number;
}

const prefix = 'data:image/jpeg;base64,';

function toFilePath(uri: string): string {
  return uri.startsWith('file://') ? uri.slice(7) : uri;
}

/**
 * Enrolls every face in a photo with more than one face, with no name prompt. A face that matches an
 * enrolled person (score at or above Config.matchThreshold) is added to that person; any other face
 * becomes a new person with a random name. Faces are handled in order.
 */
export async function batchEnroll(uri: string, mirror: boolean): Promise<EnrollOutcome[]> {
  const qsv = await getSdk();
  const store = await getStore();
  const image = await FaceImage.fromFile(toFilePath(uri), Config.maxImageEdge);
  try {
    const faces = await qsv.detect(image);
    const taken = store.list().map((p) => p.name);
    const outcomes: EnrollOutcome[] = [];
    for (const face of faces) {
      const template = await qsv.extractTemplate(image, face);
      const crop = await image.cropUri(square(face, image.width, image.height), { mirror });
      const thumb = crop.replace(prefix, '');
      const best = store.search(template, 1)[0];
      const existing = best && best.score >= Config.matchThreshold ? store.get(best.id) : undefined;
      if (existing) {
        const person = await store.enroll(existing.name, template.base64, thumb);
        outcomes.push({ crop, name: person.name, added: true, score: best.score, photoCount: person.templates.length });
      } else {
        const name = randomName(taken);
        taken.push(name);
        const person = await store.enroll(name, template.base64, thumb);
        outcomes.push({ crop, name: person.name, added: false, photoCount: person.templates.length });
      }
    }
    return outcomes;
  } finally {
    await image.dispose();
  }
}

export function BatchEnrollResults({ outcomes, onDone }: { outcomes: EnrollOutcome[]; onDone: () => void }) {
  return (
    <Screen>
      <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>{outcomes.length} faces found and enrolled</Text>
      {outcomes.map((o, i) => (
        <View key={i} style={[s.card, { flexDirection: 'row', alignItems: 'center', marginTop: 12 }]}>
          <FaceThumb uri={o.crop} size={64} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{o.name}</Text>
            <Text style={{ color: C.mute, marginTop: 2 }}>
              {o.added && o.score !== undefined
                ? `Added to this person · score ${o.score.toFixed(2)} · ${o.photoCount} photos`
                : 'New person enrolled'}
            </Text>
          </View>
        </View>
      ))}
      <View style={{ height: 16 }} />
      <Button label="Done" onPress={onDone} />
    </Screen>
  );
}
