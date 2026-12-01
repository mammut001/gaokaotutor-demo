import type { TutorEngine } from './engine';
import type { TutorRequest, TutorResponse } from './types';

export const SAMPLE_PROBLEM = '解方程：8x - 17 = 71。';

const CHECKS = [
  { id: 'check-1', question: '解方程：5y - 12 = 43。只填数字答案。', answer: 11 },
  { id: 'check-2', question: '解方程：6y - 14 = 64。只填数字答案。', answer: 13 },
];

export class OfflineTutorEngine implements TutorEngine {
  readonly name = 'offline-demo';

  async respond(request: TutorRequest): Promise<TutorResponse> {
    const base = { knowledgePoints: ['一元一次方程', '等式的性质'], raw: '离线演示' };
    if (request.problem !== SAMPLE_PROBLEM) {
      throw new Error('离线演示只支持内置示例题。');
    }

    switch (request.intent) {
      case 'start':
        return {
          ...base,
          hint: '想消去左边减掉的 17，应当对等号两边同时做什么？',
        };
      case 'continue':
        return {
          ...base,
          diagnosis: '这是固定示例提示，不是对你输入内容的自动评分。',
          hint: '两边都加上 17。整理后，想想怎样让左边只剩下 x。',
        };
      case 'full_solution':
        return {
          ...base,
          fullSolution: '两边都加 17：8x = 88。再把两边都除以 8：x = 11。',
        };
      case 'check_question': {
        const check = CHECKS.find((example) => !request.previousChecks?.includes(example.question)) ?? CHECKS[0];
        return { ...base, checkQuestion: check.question, checkId: check.id };
      }
      case 'check_answer': {
        const check = CHECKS.find((example) => request.checkId === example.id);
        const reply = request.latestStudentMessage?.trim() ?? '';
        const matches = /^[-+]?\d+(\.\d+)?$/.test(reply);
        if (!check || !matches) {
          return {
            ...base,
            understanding: 'needs_more_help',
            checkFeedback: '请只输入一个数字，例如 3。',
          };
        }
        return Number(reply) === check.answer
          ? { ...base, understanding: 'understood', checkFeedback: '数字正确。你可以继续做另一道演示题。' }
          : { ...base, understanding: 'needs_more_help', checkFeedback: '先消去常数项，再用等式两边同时除以未知数的系数。' };
      }
    }
  }
}
