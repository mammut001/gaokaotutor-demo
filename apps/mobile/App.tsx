import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet } from 'react-native';
import { TutorSession } from './src/ui/TutorSession';
import { theme } from './src/ui/theme';

export default function App() {
  return (
    <SafeAreaView style={styles.root}>
      <TutorSession />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
});
