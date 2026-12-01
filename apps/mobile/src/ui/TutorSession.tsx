import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTutorSession } from '../tutor/useTutorSession';
import { spacing, theme } from './theme';
import { CheckUnderstanding } from './CheckUnderstanding';
import { MathRichText } from './MathRichText';
import { TutorCard } from './TutorCard';

import { SAMPLE_PROBLEM } from '../tutor/offlineEngine';
const SAMPLE_WORK = '我想配方，但不确定要补几。';
const EMPTY_STATE = '我还没开始做，不知道从哪里入手。';
export function TutorSession() {
  const [followUp, setFollowUp] = useState('');
  const [checking, setChecking] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const session = useTutorSession();
  const {
    phase, setPhase, problem, setProblem, studentState, setStudentState,
    messages, loading, loadingMessage, error, solutionRequested,
    checkQuestion, checkResult, checkVisualization, checkStrategy, checkRound,
    startSession, submitStudentWork, requestFullSolution,
    beginCheck, retryCheck, submitCheckAnswer, retryLast, reset,
  } = session;
  function scrollToEnd() {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  function scrollToEndAfterKeyboard() {
    scrollToEnd();
    setTimeout(scrollToEnd, 250);
  }

  function sendFollowUp() {
    if (!followUp.trim() || loading) return;
    const text = followUp.trim();
    setFollowUp('');
    scrollToEnd();
    void submitStudentWork(text).then(scrollToEnd);
  }

  function startCheck() {
    setChecking(true);
    scrollToEnd();
    void beginCheck().then(scrollToEnd);
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        <Text style={styles.title}>GaokaoTutor</Text>
        <Text style={styles.subtitle}>一次只想一步的数学老师</Text>
        <View style={styles.statusRow}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>离线演示 · 使用原创示例和预设回复，不连接模型</Text>
        </View>

        {phase === 'problem' ? (
          <View style={styles.card}>
            <Text style={styles.label}>把题目放在这里</Text>
            <MathRichText autoMath text={problem || SAMPLE_PROBLEM} style={styles.problemPreview} />
            <Text style={styles.statusText}>本演示仅支持这道示例题。请勿输入个人信息。</Text>
            <View style={styles.row}>
              <Pressable
                style={styles.ghost}
                onPress={() => setProblem(SAMPLE_PROBLEM)}
              >
                <Text style={styles.ghostText}>填示例</Text>
              </Pressable>
              <Pressable
                style={[styles.primary, !problem.trim() && styles.disabled]}
                disabled={!problem.trim()}
                onPress={() => setPhase('state')}
              >
                <Text style={styles.primaryText}>下一步</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {phase === 'state' ? (
          <View style={styles.card}>
            <Text style={styles.label}>你现在做到哪一步了？</Text>
            <MathRichText autoMath text={problem} style={styles.problemPreview} />
            <TextInput
              style={styles.input}
              multiline
              placeholder={SAMPLE_WORK}
              placeholderTextColor={theme.placeholder}
              value={studentState}
              onChangeText={setStudentState}
            />
            <View style={styles.row}>
              <Pressable style={styles.ghost} onPress={() => setPhase('problem')}>
                <Text style={styles.ghostText}>返回</Text>
              </Pressable>
              <Pressable style={styles.ghost} onPress={() => { scrollToEnd(); void startSession('我完全不会。'); }}>
                <Text style={styles.ghostText}>我完全不会</Text>
              </Pressable>
              <Pressable style={styles.primary} onPress={() => { scrollToEnd(); void startSession(studentState.trim() || EMPTY_STATE); }}>
                <Text style={styles.primaryText}>开始辅导</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {phase === 'session' ? (
          <View style={styles.session}>
            <View style={styles.card}>
              <Text style={styles.label}>题目</Text>
              <MathRichText autoMath text={problem} style={styles.problemPreview} />
              <Pressable style={styles.ghost} onPress={() => { setChecking(false); reset(); }}>
                <Text style={styles.ghostText}>换一道题</Text>
              </Pressable>
            </View>

            {messages.map((m) =>
              m.role === 'student' ? (
                <View key={m.id} style={styles.studentBubble}>
                  <Text style={styles.studentText}>{m.text}</Text>
                </View>
              ) : m.response ? (
                <TutorCard key={m.id} response={m.response} showSolution={solutionRequested} />
              ) : null,
            )}
            {loading && !(checking && !checkQuestion) ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.faint} />
                <Text style={styles.loadingText}>{loadingMessage}</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.card}>
                <Text style={styles.error}>{error}</Text>
                <View style={styles.row}>
                  <Pressable style={styles.ghost} onPress={() => { void retryLast(); }} disabled={loading}>
                    <Text style={styles.ghostText}>重试</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {!checking ? (
              <>
                <View style={styles.card}>
                  <Text style={styles.label}>继续作答</Text>
                  <TextInput
                    style={styles.input}
                    multiline
                    placeholder="写下你的下一步…"
                    placeholderTextColor={theme.placeholder}
                    value={followUp}
                    onChangeText={setFollowUp}
                    onFocus={scrollToEndAfterKeyboard}
                    onSubmitEditing={sendFollowUp}
                    returnKeyType="send"
                  />
                  <View style={styles.row}>
                    <Pressable
                      style={[styles.primary, (!followUp.trim() || loading) && styles.disabled]}
                      onPress={sendFollowUp}
                      disabled={!followUp.trim() || loading}
                    >
                      <Text style={styles.primaryText}>发送</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.row}>
                  {!solutionRequested ? (
                    <Pressable style={styles.ghost} onPress={() => { scrollToEnd(); void requestFullSolution(); }} disabled={loading}>
                      <Text style={styles.ghostText}>我还是不会 / 给我完整讲解</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.ghost} onPress={startCheck} disabled={loading}>
                    <Text style={styles.ghostText}>检查我是否真的会</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <CheckUnderstanding
                  key={checkRound}
                  checkQuestion={checkQuestion}
                  checkVisualization={checkVisualization}
                  checkStrategy={checkStrategy}
                  checkRound={checkRound}
                  checkResult={checkResult}
                  loading={loading}
                  onSubmitAnswer={(a) => { void submitCheckAnswer(a).then(scrollToEnd); }}
                  onRetry={() => { void retryLast().then(scrollToEnd); }}
                  onNextCheck={startCheck}
                  onRetryCheck={retryCheck}
                  onInputFocus={scrollToEndAfterKeyboard}
                />
                <View style={styles.row}>
                  <Pressable style={styles.ghost} onPress={() => setChecking(false)} disabled={loading}>
                    <Text style={styles.ghostText}>回到这道题</Text>
                  </Pressable>
                  <Pressable style={styles.ghost} onPress={() => { setChecking(false); reset(); }}>
                    <Text style={styles.ghostText}>换一道题</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        ) : null}

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: '700', color: theme.ink },
  subtitle: { fontSize: 14, color: theme.muted },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.faint },
  statusText: { fontSize: 12, color: theme.muted },
  card: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderWidth: 1,
    borderRadius: theme.radius,
    padding: spacing.md,
    gap: spacing.sm,
  },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted },
  input: {
    borderColor: theme.line,
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm,
    minHeight: 88,
    fontSize: 15,
    color: theme.ink,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  problemPreview: { fontSize: 15, color: theme.ink, lineHeight: 22 },
  row: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', flexWrap: 'wrap' },
  primary: { backgroundColor: theme.accent, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  primaryText: { color: '#fff', fontWeight: '600' },
  ghost: { borderColor: theme.line, borderWidth: 1, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  ghostText: { color: theme.ink },
  disabled: { opacity: 0.45 },
  session: { gap: spacing.md },
  studentBubble: {
    alignSelf: 'flex-end',
    backgroundColor: theme.accentSoft,
    borderRadius: 12,
    padding: spacing.sm,
    maxWidth: '92%',
  },
  studentText: { color: theme.ink, fontSize: 15, lineHeight: 22 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  loadingText: { flex: 1, color: theme.faint },
  error: { color: '#A33327' },
});
