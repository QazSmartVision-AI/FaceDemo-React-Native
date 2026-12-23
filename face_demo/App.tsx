import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, StatusBar, Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { initEdition } from './src/sdk';
import { HomeScreen } from './src/HomeScreen';
import { EnrollScreen } from './src/EnrollScreen';
import { IdentifyScreen } from './src/IdentifyScreen';
import { EnrolledScreen } from './src/EnrolledScreen';
import { LiveIdentifyScreen } from './src/LiveIdentifyScreen';
import { QuickstartScreen } from './src/QuickstartScreen';
import { C } from './src/ui';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type Route = { screen: string; params?: any };

export default function App() {
  const [stack, setStack] = useState<Route[]>([{ screen: 'home' }]);
  const [ready, setReady] = useState(false);

  useEffect(() => { initEdition().finally(() => setReady(true)); }, []);

  const top = stack[stack.length - 1]!;
  const nav = (screen: string, params?: any) => setStack((s) => [...s, { screen, params }]);
  const goBack = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  useEffect(() => {
    if (stack.length <= 1) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [stack.length, goBack]);

  const titles: Record<string, string> = {
    home: '', enroll: 'Enroll face', identify: 'Identify face', enrolled: 'Enrolled faces', quickstart: 'Quickstart', live: '',
  };
  const fullscreen = top.screen === 'home' || top.screen === 'live';

  return (
   <SafeAreaProvider>
    <SafeAreaView edges={top.screen === 'live' || (fullscreen && Platform.OS === 'android') ? [] : undefined} style={{ flex: 1, backgroundColor: top.screen === 'live' ? '#000' : C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.brandPrimary} />
      {!fullscreen ? (
        <View style={st.bar}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={goBack} style={st.back}><Text style={st.backText}>‹ Back</Text></TouchableOpacity>
          <Text style={st.title}>{titles[top.screen]}</Text>
          <View style={st.headerSpacer} />
        </View>
      ) : null}
      {!ready ? (
        <View style={{ flex: 1 }} />
      ) : top.screen === 'home' ? (
        <HomeScreen nav={nav} />
      ) : top.screen === 'enroll' ? (
        <EnrollScreen params={top.params} goBack={goBack} />
      ) : top.screen === 'identify' ? (
        <IdentifyScreen params={top.params} goBack={goBack} />
      ) : top.screen === 'enrolled' ? (
        <EnrolledScreen />
      ) : top.screen === 'quickstart' ? (
        <QuickstartScreen />
      ) : (
        <LiveIdentifyScreen goBack={goBack} />
      )}
    </SafeAreaView>
   </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: C.brandPrimary, flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 12 },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  back: { width: 64, minHeight: 48, justifyContent: 'center' },
  headerSpacer: { width: 64 },
  backText: { color: '#fff', fontSize: 16 },
});
