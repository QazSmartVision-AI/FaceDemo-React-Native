import React, { useEffect, useState } from 'react';
import { Text, View, FlatList, Image, TouchableOpacity, Alert } from 'react-native';
import { getStore, Person } from './faceStore';
import { C } from './ui';

export function EnrolledScreen() {
  const [people, setPeople] = useState<Person[]>([]);
  const reload = () => getStore().then((st) => setPeople([...st.list()]));
  useEffect(() => {
    void reload();
  }, []);

  const del = (p: Person) =>
    Alert.alert(`Delete ${p.name}?`, 'Their face data will be removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { (await getStore()).remove(p.id).then(reload); } },
    ]);

  if (people.length === 0)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: 32 }}>
        <Text style={{ fontSize: 18, fontWeight: '600', color: C.ink }}>No faces enrolled</Text>
        <Text style={{ color: C.mute, marginTop: 4, textAlign: 'center' }}>Use Enroll face on the home screen to add people.</Text>
      </View>
    );

  return (
    <FlatList
      style={{ backgroundColor: C.bg }}
      data={people}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#fff', marginHorizontal: 12, marginTop: 8, borderRadius: 12 }}>
          <Image source={{ uri: `data:image/jpeg;base64,${item.thumbnail}` }} style={{ width: 56, height: 56, borderRadius: 10 }} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 16, color: C.ink }}>{item.name}</Text>
            <Text style={{ color: C.mute }}>{item.templates.length} {item.templates.length === 1 ? 'photo' : 'photos'}</Text>
          </View>
          <TouchableOpacity onPress={() => del(item)}><Text style={{ color: C.spoof, fontSize: 15 }}>Delete</Text></TouchableOpacity>
        </View>
      )}
    />
  );
}
