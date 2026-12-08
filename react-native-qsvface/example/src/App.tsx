import { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { QsvFace } from 'react-native-qsvface';

export default function App() {
  const [status, setStatus] = useState('Checking…');

  useEffect(() => {
    (async () => {
      try {
        const edition = await QsvFace.linkedEdition();
        const appId = await QsvFace.applicationId();
        setStatus(`Linked edition: ${edition}\nApp id: ${appId}`);
      } catch (e: any) {
        setStatus(`Error: ${e?.message ?? e}`);
      }
    })();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  text: { textAlign: 'center' },
});
