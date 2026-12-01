import type { InteractiveSpec } from '../interactive/types';
import type { MathVisualization } from '../visualization/types';

export type TutorIntent =
  | 'start'
  | 'continue'
  | 'full_solution'
  | 'check_question'
  | 'check_answer';

export type UnderstandingState = 'understood' | 'needs_more_help' | 'unknown';

export interface TutorTurn {
  role: 'student' | 'tutor';
  text: string;
}

export interface TutorRequest {
  problem: string;
  visualContext?: string;
  uncertainInfo?: string;
  studentState: string;
  intent: TutorIntent;
  latestStudentMessage?: string;
  checkQuestion?: string;
  checkId?: string;
  /** Check questions already asked this session; the server varies the next one. */
  previousChecks?: string[];
  history: TutorTurn[];
}

/** A check the server made itself: an exact solve, or three independent full solutions that agree. */
export interface Verification {
  source: 'solver' | 'consensus';
  verdict: 'correct' | 'wrong' | 'checked' | 'corrected';
}

export interface TutorResponse {
  knowledgePoints: string[];
  diagnosis?: string;
  hint?: string;
  explanation?: string;
  fullSolution?: string;
  checkQuestion?: string;
  checkId?: string;
  checkFeedback?: string;
  understanding?: UnderstandingState;
  checkAnswer?: string;
  checkVisualization?: MathVisualization;
  /** How this check varies the original problem, e.g. 逆向. */
  checkStrategy?: string;
  verification?: Verification;
  /** Sliders for this problem's topic, built by the server (scripts/interactive_spec.py). */
  interactive?: InteractiveSpec;
  raw: string;
}

export interface SessionMessage {
  id: string;
  role: 'student' | 'tutor';
  text: string;
  response?: TutorResponse;
}
