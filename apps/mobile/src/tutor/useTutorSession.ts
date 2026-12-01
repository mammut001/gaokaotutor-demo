import { useCallback, useMemo, useState } from 'react';
import { OfflineTutorEngine } from './offlineEngine';
import type { SessionMessage, TutorRequest, TutorResponse, TutorTurn } from './types';
import type { TutorEngine } from './engine';
import type { MathVisualization } from '../visualization/types';

export type SessionPhase = 'problem' | 'state' | 'session';

type TutorAction = Omit<TutorRequest, 'problem' | 'studentState' | 'history'> & {
  studentState?: string;
};

export function useTutorSession() {
  const engine: TutorEngine = useMemo(() => new OfflineTutorEngine(), []);
  const [phase, setPhase] = useState<SessionPhase>('problem');
  const [problem, setProblem] = useState('');
  const [studentState, setStudentState] = useState('');
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [solutionRequested, setSolutionRequested] = useState(false);
  const [checkQuestion, setCheckQuestion] = useState<string | null>(null);
  const [checkId, setCheckId] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<TutorResponse | null>(null);
  const [pendingAction, setPendingAction] = useState<TutorAction | null>(null);
  const [checkVisualization, setCheckVisualization] = useState<MathVisualization | null>(null);
  const [checkStrategy, setCheckStrategy] = useState<string | null>(null);
  const [previousChecks, setPreviousChecks] = useState<string[]>([]);

  const history: TutorTurn[] = messages.map((m) => ({ role: m.role, text: m.text }));

  const ask = useCallback(
    async (request: Omit<TutorRequest, 'problem' | 'studentState' | 'history'> & { studentState?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const response = await engine.respond({
          ...request,
          problem,
          studentState: request.studentState ?? studentState,
          history,
        });
        return response;
      } catch (e) {
        setError(e instanceof Error ? e.message : '演示无法继续，请重试。');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [engine, problem, studentState, messages],
  );

  const execute = useCallback(
    async (action: TutorAction) => {
      setPendingAction(action);
      const response = await ask(action);
      if (response) setPendingAction(null);
      return response;
    },
    [ask],
  );

  const pushTutorMessage = useCallback((response: TutorResponse) => {
    const tutorMessage: SessionMessage = {
      id: `t-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      role: 'tutor',
      text: response.hint ?? response.diagnosis ?? response.explanation ?? response.raw,
      response,
    };
    setMessages((prev) => [...prev, tutorMessage]);
  }, []);

  const startSession = useCallback(
    async (withState: string) => {
      const first: SessionMessage = {
        id: `s-${Date.now()}`,
        role: 'student',
        text: withState.trim() ? withState.trim() : '我完全不会。',
      };
      setMessages([first]);
      setPhase('session');
      setSolutionRequested(false);
      setCheckQuestion(null);
      setCheckId(null);
      setCheckResult(null);
      setPreviousChecks([]);
      const action: TutorAction = { intent: 'start', studentState: withState };
      const response = await execute(action);
      if (response) pushTutorMessage(response);
    },
    [execute, pushTutorMessage],
  );

  const submitStudentWork = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;
      setMessages((prev) => [...prev, { id: `s-${Date.now()}`, role: 'student', text: trimmed }]);
      const action: TutorAction = { intent: 'continue', latestStudentMessage: trimmed };
      const response = await execute(action);
      if (response) pushTutorMessage(response);
    },
    [execute, loading, pushTutorMessage],
  );

  const requestFullSolution = useCallback(async () => {
    if (loading || solutionRequested) return;
    setSolutionRequested(true);
    setMessages((prev) => [
      ...prev,
      { id: `s-${Date.now()}`, role: 'student', text: '我还是不会，给我完整讲解。' },
    ]);
    const action: TutorAction = {
      intent: 'full_solution',
      latestStudentMessage: '我还是不会，给我完整讲解。',
    };
    const response = await execute(action);
    if (response) pushTutorMessage(response);
  }, [execute, loading, solutionRequested, pushTutorMessage]);

  const showCheck = useCallback((response: TutorResponse) => {
    const question = response.checkQuestion!;
    setCheckQuestion(question);
    setCheckId(response.checkId ?? null);
    setCheckVisualization(response.checkVisualization ?? null);
    setCheckStrategy(response.checkStrategy ?? null);
    setPreviousChecks((prev) => [...prev, question]);
  }, []);

  const beginCheck = useCallback(async () => {
    if (loading) return;
    setCheckQuestion(null);
    setCheckId(null);
    setCheckResult(null);
    const action: TutorAction = {
      intent: 'check_question',
      latestStudentMessage: '我想确认自己是不是真会了。',
      previousChecks,
    };
    const response = await execute(action);
    if (response?.checkQuestion) {
      showCheck(response);
    } else if (response) {
      setError('检测题生成失败，请重试。');
      setPendingAction(action);
    }
  }, [execute, loading, previousChecks]);

  const submitCheckAnswer = useCallback(
    async (answer: string) => {
      const trimmed = answer.trim();
      if (!trimmed || loading || (!checkQuestion && !checkId)) return;
      const action: TutorAction = {
        intent: 'check_answer',
        latestStudentMessage: trimmed,
        checkQuestion: checkQuestion ?? undefined,
        checkId: checkId ?? undefined,
      };
      const response = await execute(action);
      if (response) {
        const result = response.understanding
          ? response
          : { ...response, understanding: 'unknown' as const };
        setCheckResult(result);
        if (result.understanding === 'unknown') setPendingAction(action);
      }
    },
    [execute, loading, checkQuestion, checkId],
  );

  /** Keep the same check question and let the student answer it again after a hint. */
  const retryCheck = useCallback(() => {
    if (loading) return;
    setCheckResult(null);
    setPendingAction(null);
  }, [loading]);

  const retryLast = useCallback(async () => {
    if (loading || !pendingAction) return;
    const action = pendingAction;
    const response = await execute(action);
    if (!response) return;
    if (action.intent === 'check_question') {
      if (response.checkQuestion) {
        showCheck(response);
      } else {
        setError('检测题生成失败，请重试。');
        setPendingAction(action);
      }
      return;
    }
    if (action.intent === 'check_answer') {
      const result = response.understanding
        ? response
        : { ...response, understanding: 'unknown' as const };
      setCheckResult(result);
      if (result.understanding === 'unknown') setPendingAction(action);
      return;
    }
    pushTutorMessage(response);
  }, [execute, loading, pendingAction, pushTutorMessage, showCheck]);

  const reset = useCallback(() => {
    setPhase('problem');
    setProblem('');
    setStudentState('');
    setMessages([]);
    setError(null);
    setLoading(false);
    setSolutionRequested(false);
    setCheckQuestion(null);
    setCheckId(null);
    setCheckVisualization(null);
    setCheckStrategy(null);
    setPreviousChecks([]);
    setCheckResult(null);
    setPendingAction(null);
  }, []);

  return {
    phase,
    setPhase,
    problem,
    setProblem,
    studentState,
    setStudentState,
    messages,
    loading,
    loadingMessage: '正在准备演示回复…',
    error,
    solutionRequested,
    checkQuestion,
    checkId,
    checkResult,
    checkVisualization,
    checkStrategy,
    checkRound: previousChecks.length,
    startSession,
    submitStudentWork,
    requestFullSolution,
    beginCheck,
    retryCheck,
    submitCheckAnswer,
    retryLast,
    reset,
  };
}
