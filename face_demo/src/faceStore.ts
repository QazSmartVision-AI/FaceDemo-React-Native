import AsyncStorage from '@react-native-async-storage/async-storage';
import { FaceTemplate } from './faceSdk';

// Enrolled people, persisted in AsyncStorage. 1:N search compares a probe with every enrolled
// template using FaceTemplate.verify. Templates and the thumbnail are kept as base64.
export interface Person {
  id: string;
  name: string;
  enrolledAt: number;
  templates: string[]; // base64 templates
  thumbnail: string; // base64 JPEG
}

export interface Match {
  id: string;
  score: number;
}

const KEY = 'qsv.faces.v1';

export class FaceStore {
  private people: Person[] = [];

  static async open(): Promise<FaceStore> {
    const store = new FaceStore();
    try {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) store.people = JSON.parse(raw) as Person[];
    } catch {
      store.people = [];
    }
    return store;
  }

  list(): Person[] {
    return this.people;
  }
  get size(): number {
    return this.people.length;
  }
  get(id: string): Person | undefined {
    return this.people.find((p) => p.id === id);
  }
  findByName(name: string): Person | undefined {
    const n = name.trim().toLowerCase();
    return this.people.find((p) => p.name.toLowerCase() === n);
  }

  /** Enrolls a face. A known name gets this photo as an extra template; otherwise a new person. */
  async enroll(name: string, template: string, thumbnail: string): Promise<Person> {
    const clean = name.trim();
    let person = this.findByName(clean);
    if (person) {
      person.templates.push(template);
    } else {
      person = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name: clean,
        enrolledAt: Date.now(),
        templates: [template],
        thumbnail,
      };
      this.people.push(person);
    }
    await this.save();
    return person;
  }

  /** 1:N search: best FaceTemplate.verify score per person, highest first. */
  search(probe: FaceTemplate, maxResults: number): Match[] {
    return this.people
      .map((p) => ({
        id: p.id,
        score: Math.max(
          ...p.templates.map((t) => FaceTemplate.verify(probe, FaceTemplate.fromBase64(t)))
        ),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
  }

  async remove(id: string): Promise<void> {
    this.people = this.people.filter((p) => p.id !== id);
    await this.save();
  }
  async clear(): Promise<void> {
    this.people = [];
    await this.save();
  }

  private save(): Promise<void> {
    return AsyncStorage.setItem(KEY, JSON.stringify(this.people));
  }
}

let store: Promise<FaceStore> | null = null;
export function getStore(): Promise<FaceStore> {
  if (!store) store = FaceStore.open();
  return store;
}
