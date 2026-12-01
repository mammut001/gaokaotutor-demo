import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OfflineTutorEngine, SAMPLE_PROBLEM } from './offlineEngine';
import type { TutorRequest } from './types';

const engine = new OfflineTutorEngine();
const base = { problem: SAMPLE_PROBLEM, studentState: '', history: [] };

async function respond(intent: TutorRequest['intent'], options: Partial<TutorRequest> = {}) {
  return engine.respond({ ...base, ...options, intent });
}

test('guidance does not include the requested full solution', async () => {
  for (const intent of ['start', 'continue'] as const) {
    const result = await respond(intent);
    assert.ok(result.hint);
    assert.equal(result.fullSolution, undefined);
    assert.doesNotMatch(result.hint, /x\s*=\s*11/);
  }
  assert.match((await respond('full_solution')).fullSolution ?? '', /x\s*=\s*11/);
});

test('the built-in transfer check rotates and only checks exact numeric answers', async () => {
  const first = await respond('check_question');
  assert.ok(first.checkQuestion && first.checkId);
  const second = await respond('check_question', { previousChecks: [first.checkQuestion] });
  assert.notEqual(first.checkId, second.checkId);
  assert.equal((await respond('check_answer', { checkId: first.checkId, latestStudentMessage: '11' })).understanding, 'understood');
  for (const reply of ['8', '11?', 'eleven']) {
    assert.equal((await respond('check_answer', { checkId: first.checkId, latestStudentMessage: reply })).understanding, 'needs_more_help');
  }
});

test('arbitrary problems are not handled by the demonstration', async () => {
  await assert.rejects(respond('start', { problem: 'anything else' }), /内置示例/);
});
