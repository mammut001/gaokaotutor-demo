import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { verificationLabel, type Verification } from '../tutor';

export function VerificationBadge({ verification }: { verification?: Verification }) {
  const label = verificationLabel(verification);
  if (!label) return null;
  return (
    <View style={[styles.badge, styles[label.tone]]}>
      <Text style={[styles.text, label.tone === 'bad' ? styles.badText : styles.goodText]}>{label.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  good: { backgroundColor: '#EAF2EC', borderColor: '#B9D3BF' },
  bad: { backgroundColor: '#FBEDEA', borderColor: '#E8C1B8' },
  neutral: { backgroundColor: '#F3F2EE', borderColor: '#E0DED6' },
  text: { fontSize: 12, fontWeight: '600' },
  goodText: { color: '#2F5D3A' },
  badText: { color: '#8A3A2B' },
});
