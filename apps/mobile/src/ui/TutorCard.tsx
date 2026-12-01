import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { TutorResponse } from '../tutor';
import { MathRichText } from './MathRichText';
import { VerificationBadge } from './VerificationBadge';
import { spacing, theme } from './theme';

export function TutorCard({ response, showSolution }: { response: TutorResponse; showSolution: boolean }) {
  return (
    <View style={styles.card}>
      <VerificationBadge verification={response.verification} />
      {response.knowledgePoints.length > 0 ? (
        <Text style={styles.kp}>{response.knowledgePoints.join(' · ')}</Text>
      ) : null}
      {response.diagnosis ? (
        <View style={styles.block}>
          <Text style={styles.label}>老师判断</Text>
          <MathRichText autoMath text={response.diagnosis} style={styles.body} />
        </View>
      ) : null}
      {response.hint ? (
        <View style={[styles.block, styles.hint]}>
          <Text style={styles.label}>下一步</Text>
          <MathRichText autoMath text={response.hint} style={styles.body} />
        </View>
      ) : null}
      {response.explanation ? (
        <View style={styles.block}>
          <Text style={styles.label}>讲解</Text>
          <MathRichText autoMath text={response.explanation} style={styles.body} />
        </View>
      ) : null}
      {showSolution && response.fullSolution ? (
        <View style={styles.block}>
          <Text style={styles.label}>完整讲解</Text>
          <MathRichText autoMath text={response.fullSolution} style={styles.body} />
        </View>
      ) : null}
      {response.checkFeedback ? (
        <View style={styles.block}>
          <Text style={styles.label}>
            {response.understanding === 'understood' ? '理解了' : response.understanding === 'needs_more_help' ? '还需要继续' : '反馈'}
          </Text>
          <MathRichText autoMath text={response.checkFeedback} style={styles.body} />
        </View>
      ) : null}
      {response.checkQuestion ? (
        <View style={styles.block}>
          <Text style={styles.label}>检测题</Text>
          <MathRichText autoMath text={response.checkQuestion} style={styles.body} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderWidth: 1,
    borderRadius: theme.radius,
    padding: spacing.md,
    gap: spacing.sm,
  },
  kp: { color: theme.muted, fontSize: 12 },
  block: { gap: 4 },
  hint: {
    backgroundColor: theme.hintBg,
    borderColor: theme.hintBorder,
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm,
  },
  label: { color: theme.accent, fontSize: 12, fontWeight: '600' },
  body: { color: theme.ink, fontSize: 15, lineHeight: 22 },
});
