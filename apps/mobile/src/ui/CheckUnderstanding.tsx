import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TutorResponse } from '../tutor';
import { MathRichText } from './MathRichText';
import { VerificationBadge } from './VerificationBadge';
import { spacing, theme } from './theme';
import type { MathVisualization } from '../visualization/types';
import { GeometryDiagram } from './GeometryDiagram';

interface Props {
  checkQuestion: string | null;
  checkVisualization: MathVisualization | null;
  checkStrategy: string | null;
  checkRound: number;
  checkResult: TutorResponse | null;
  loading: boolean;
  onSubmitAnswer: (answer: string) => void;
  onRetry: () => void;
  onNextCheck: () => void;
  onRetryCheck: () => void;
  onInputFocus?: () => void;
}

/** Ignore taps on the result buttons briefly, so a double tap on 提交 cannot skip the feedback. */
const RESULT_TAP_GUARD_MS = 700;

export function CheckUnderstanding({
  checkQuestion,
  checkVisualization,
  checkStrategy,
  checkRound,
  checkResult,
  loading,
  onSubmitAnswer,
  onRetry,
  onNextCheck,
  onRetryCheck,
  onInputFocus,
}: Props) {
  const [answer, setAnswer] = useState('');
  const [resultReady, setResultReady] = useState(false);

  useEffect(() => {
    setResultReady(false);
    if (!checkResult) return;
    const timer = setTimeout(() => setResultReady(true), RESULT_TAP_GUARD_MS);
    return () => clearTimeout(timer);
  }, [checkResult]);
  const resultLocked = loading || !resultReady;

  function submit() {
    const trimmed = answer.trim();
    if (!trimmed || loading) return;
    onSubmitAnswer(trimmed);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>
        检测题{checkRound > 0 ? ` · 第 ${checkRound} 题` : ''}{checkStrategy ? ` · 考法：${checkStrategy}` : ''}
      </Text>
      {checkQuestion ? (
        <MathRichText autoMath text={checkQuestion} style={styles.question} />
      ) : (
        <Text style={styles.muted}>正在准备一个小变式…</Text>
      )}
      {checkVisualization?.type === 'geometry' ? <GeometryDiagram spec={checkVisualization} /> : null}
      {!checkResult ? (
        <View style={styles.answerBox}>
          <TextInput
            style={styles.input}
            multiline
            placeholder="写下你的答案或关键一步…"
            placeholderTextColor={theme.placeholder}
            value={answer}
            onChangeText={setAnswer}
            onFocus={onInputFocus}
            onSubmitEditing={submit}
            returnKeyType="send"
          />
          <View style={styles.row}>
            <Pressable
              style={[styles.primary, (!answer.trim() || loading) && styles.disabled]}
              onPress={submit}
              disabled={!answer.trim() || loading}
            >
              <Text style={styles.primaryText}>提交检测</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.result,
            checkResult.understanding === 'understood'
              ? styles.good
              : checkResult.understanding === 'needs_more_help'
                ? styles.retry
                : styles.unknown,
          ]}
        >
          <Text style={styles.resultTitle}>
            {checkResult.understanding === 'understood'
              ? '理解了'
              : checkResult.understanding === 'needs_more_help'
                ? '还需要继续'
                : '这次没有判断成功'}
          </Text>
          <VerificationBadge verification={checkResult.verification} />
          <MathRichText
            autoMath
            text={checkResult.checkFeedback ??
              (checkResult.understanding === 'unknown' ? '模型没有给出可识别的判断，请再试一次。' : '')}
            style={styles.body}
          />
          {checkResult.understanding === 'needs_more_help' && checkResult.hint ? (
            <MathRichText autoMath text={checkResult.hint} style={styles.body} />
          ) : null}
          {checkResult.understanding === 'unknown' ? (
            <View style={styles.row}>
              <Pressable style={styles.ghost} onPress={onRetry} disabled={loading}>
                <Text style={styles.ghostText}>重试判断</Text>
              </Pressable>
            </View>
          ) : checkResult.understanding === 'needs_more_help' ? (
            <View style={styles.row}>
              <Pressable style={styles.ghost} onPress={onNextCheck} disabled={resultLocked}>
                <Text style={styles.ghostText}>换一道</Text>
              </Pressable>
              <Pressable style={[styles.primary, resultLocked && styles.disabled]} onPress={onRetryCheck} disabled={resultLocked}>
                <Text style={styles.primaryText}>看完提示，再试一次</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.row}>
              <Pressable style={[styles.primary, resultLocked && styles.disabled]} onPress={onNextCheck} disabled={resultLocked}>
                <Text style={styles.primaryText}>换个角度再测一道</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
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
  label: { fontSize: 13, fontWeight: '600', color: theme.muted },
  question: { fontSize: 16, color: theme.ink, lineHeight: 25 },
  muted: { color: theme.faint },
  body: { fontSize: 15, color: theme.ink, lineHeight: 22 },
  answerBox: { gap: spacing.sm },
  input: {
    borderColor: theme.line,
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm,
    minHeight: 64,
    fontSize: 15,
    color: theme.ink,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  primary: { backgroundColor: theme.accent, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  primaryText: { color: '#fff', fontWeight: '600' },
  ghost: { borderColor: theme.line, borderWidth: 1, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  disabled: { opacity: 0.45 },
  result: { borderRadius: 8, padding: spacing.sm, gap: 4 },
  good: { backgroundColor: theme.accentSoft },
  retry: { backgroundColor: theme.hintBg },
  unknown: { backgroundColor: '#FFF4D6' },
  resultTitle: { fontSize: 17, fontWeight: '700', color: theme.ink },
  ghostText: { color: theme.ink },
});
