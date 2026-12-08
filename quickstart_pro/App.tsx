import React, { useEffect, useState } from 'react';
import { BackHandler, StatusBar, Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { initEdition } from './src/sdk';
import { HomeScreen } from './src/HomeScreen';
import { VerifyScreen } from './src/VerifyScreen';
import { IdentifyScreen } from './src/IdentifyScreen';
import { Colors } from './src/ui';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type Route = 'home' | 'verify' | 'identify';

export default function App() {
  const [route, setRoute] = useState<Route>('home');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initEdition().finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (route === 'home') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute('home');
      return true;
    });
    return () => subscription.remove();
  }, [route]);

  const heading =
    route === 'home' ? 'Quickstart Pro' : route === 'verify' ? '1:1 Verification' : '1:N Identification';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bg }}>
        <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
        <View style={styles.bar}>
          {route !== 'home' ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => setRoute('home')} style={styles.back}>
              <Text style={styles.backText}>‹ Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text style={styles.title}>{heading}</Text>
          <View style={styles.headerSpacer} />
        </View>
        {!ready ? (
          <View style={{ flex: 1 }} />
        ) : route === 'home' ? (
          <HomeScreen onNavigate={setRoute} />
        ) : route === 'verify' ? (
          <VerifyScreen />
        ) : (
          <IdentifyScreen />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 12,
  },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  back: { width: 64, minHeight: 48, justifyContent: 'center' },
  headerSpacer: { width: 64 },
  backText: { color: '#fff', fontSize: 16 },
});
