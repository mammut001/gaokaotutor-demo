const DISPLAY_MATH = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]/;
const INLINE_MATH_PAREN = /\\\([\s\S]+?\\\)/;
// A $...$ pair is math only when NEITHER side touches a digit: "$20",
// "20$" and "$20-$30" are prices/ranges, "$x=2$" is math.
const INLINE_MATH_DOLLAR = /(?<!\d)\$[^$\n]+?\$(?!\d)/;
const BARE_LATEX_COMMAND = /\\(?:frac|sqrt|sum|prod|int|lim|sin|cos|tan|log|ln|cdot|times|div|pm|le|ge|neq|approx|infty|alpha|beta|gamma|theta|pi|Delta|left|right)\b/;
const CJK = /[\u3400-\u9fff]/;

/** Return true only when the string contains markup we can render safely. */
export function hasMathMarkup(text: string): boolean {
  const value = text ?? '';
  if (!value || value.length > 8_000) return false;
  return DISPLAY_MATH.test(value) || INLINE_MATH_PAREN.test(value) || INLINE_MATH_DOLLAR.test(value) || looksLikeBareLatex(value);
}

/**
 * KaTeX auto-render expects delimiters. If the entire string looks like a bare
 * TeX expression (for example `\\frac{1}{2}`), wrap it as inline math. Mixed
 * Chinese prose is never guessed/wrapped; it must contain explicit delimiters.
 */
export function prepareMathText(text: string): string {
  const value = text ?? '';
  if (DISPLAY_MATH.test(value) || INLINE_MATH_PAREN.test(value) || INLINE_MATH_DOLLAR.test(value)) return value;
  return looksLikeBareLatex(value) ? `\\(${value.trim()}\\)` : value;
}

export function looksLikeBareLatex(text: string): boolean {
  const value = (text ?? '').trim();
  if (!value || value.length > 1_000 || CJK.test(value)) return false;
  if (!BARE_LATEX_COMMAND.test(value)) return false;
  // Refuse things that look like HTML or prose. KaTeX will still receive the
  // original string through textContent, never innerHTML.
  if (/[<>]/.test(value)) return false;
  return /^[A-Za-z0-9\\{}()[\]^_+\-*/=.,:;|\s]+$/.test(value);
}

export interface TextSegment {
  kind: 'prose' | 'display';
  text: string;
}

/**
 * One paragraph break stays. A taller run of blank lines (including lines that
 * are only spaces) collapses to that single break, then the edges are trimmed
 * so a display block is not padded by empty lines of its own.
 */
function normalizeProse(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/(?:[^\S\n]*\n){3,}/g, '\n\n').trim();
}

function pushProse(out: TextSegment[], raw: string) {
  const text = normalizeProse(raw);
  if (text) out.push({ kind: 'prose', text });
}

/**
 * Split text so long display math can be pulled out of the shared DOM block
 * and rendered inside a native horizontal ScrollView. Inline math stays with
 * its surrounding prose so a sentence like "你可以先看 $x^2-4x$。"
 * keeps rendering as one line. Whitespace-only pieces are dropped. Unmatched
 * delimiters stay prose.
 */
export function splitDisplayMath(text: string): TextSegment[] {
  const value = text ?? '';
  if (!value) return [];
  const pattern = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]/g;
  const out: TextSegment[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(value)) !== null) {
    if (m.index > last) pushProse(out, value.slice(last, m.index));
    out.push({ kind: 'display', text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < value.length) pushProse(out, value.slice(last));
  return out;
}

// One math atom. Commas are not atoms: they join a run only inside braces, so a
// prose list ("1, 2, 3", "a, b") is never one formula. `|` is the set bar.
const MATH_ATOM = /[A-Za-z0-9_^²³+\-/=<>≤≥≠()×÷·αβθπ∠∥⊥°△{}|\u2223\u2229\u222A\u2208\u2209\u2286\u2282\u2205\u211D]/;
// Something that only appears in a formula: a relation, power, subscript, an
// operator between two operands (x-5, 2x+1), a coefficient on a letter (2x),
// or set notation ({…}, ∩, ∈, ℝ).
const MATH_SIGNAL = /[=<>≤≥≠^_²³×÷·∥⊥]|[A-Za-z0-9)αβθπ]\s*[+\-/]\s*[A-Za-z0-9(αβθπ]|\d[A-Za-z]|(?:sin|cos|tan)\s*[αβθx]|[{\u2229\u222A\u2208\u2209\u2286\u2282\u2205\u211D]/;
const SYMBOL_TEX: Record<string, string> = {
  '²': '^2', '³': '^3', '≤': '\\le ', '≥': '\\ge ', '≠': '\\ne ', '×': '\\times ', '÷': '\\div ', '·': '\\cdot ',
  'α': '\\alpha ', 'β': '\\beta ', 'θ': '\\theta ', 'π': '\\pi ',
  // System fonts draw ∥ like ı; geometry reads better set as math.
  '∠': '\\angle ', '∥': '\\parallel ', '⊥': '\\perp ', '°': '^\\circ ', '△': '\\triangle ',
  // Set operators. `{` `}` are escaped separately so they stay literal braces.
  '\u2229': '\\cap ', // ∩
  '\u222A': '\\cup ', // ∪
  '\u2208': '\\in ', // ∈
  '\u2209': '\\notin ', // ∉
  '\u2286': '\\subseteq ', // ⊆
  '\u2282': '\\subset ', // ⊂
  '\u2205': '\\varnothing ', // ∅
  '\u211D': '\\mathbb{R} ', // ℝ
  '\u2223': '\\mid ', // ∣
};

function isMathAtom(ch: string): boolean {
  return ch.length === 1 && MATH_ATOM.test(ch);
}

/**
 * End index of the math run starting at `start`. A comma counts only while
 * braces are open, and a run stops at Chinese (or any other non-math character)
 * so punctuation between two sets stays prose.
 */
function scanMathRun(value: string, start: number): number {
  const n = value.length;
  let j = start;
  let depth = 0;
  while (j < n) {
    const ch = value[j];
    if (ch === '{') {
      depth += 1;
      j += 1;
      continue;
    }
    if (ch === '}') {
      if (depth > 0) depth -= 1;
      j += 1;
      continue;
    }
    if (ch === ',') {
      if (depth > 0) {
        j += 1;
        continue;
      }
      break;
    }
    if (isMathAtom(ch)) {
      j += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      let k = j;
      while (k < n && (value[k] === ' ' || value[k] === '\t')) k += 1;
      const next = k < n ? value[k] : '';
      if (next && (isMathAtom(next) || (next === ',' && depth > 0))) {
        j = k;
        continue;
      }
      break;
    }
    break;
  }
  return j > start ? j : start + 1;
}

function toTex(run: string): string {
  // Escape the set's own braces first. Grouping braces for a_10 / x^10 are
  // inserted below; if those were escaped too, KaTeX would draw them literally.
  // Inside a set the bar is "such that" (\mid), so "{x|-5<x}" keeps -5 a negative number;
  // outside braces it stays an absolute-value bar.
  let depth = 0;
  let tex = run.replace(/[{}|]/g, (c) => {
    if (c === '{') { depth += 1; return '\\{'; }
    if (c === '}') { depth = Math.max(0, depth - 1); return '\\}'; }
    return depth > 0 ? '\\mid ' : c;
  });
  tex = tex.replace(/[²³≤≥≠×÷·αβθπ∠∥⊥°△\u2229\u222A\u2208\u2209\u2286\u2282\u2205\u211D\u2223]/g, (c) => SYMBOL_TEX[c]);
  // "2sin2α": no word boundary between digits and letters, so look for letters on either side instead.
  tex = tex.replace(/(?<![A-Za-z\\])(sin|cos|tan)(?![A-Za-z])/g, '\\$1 ');
  // Multi-character subscripts and powers need braces: a_10, q^(n-1), x^10.
  tex = tex.replace(/_(\d{2,})/g, '_{$1}').replace(/\^\(([^()]+)\)/g, '^{$1}').replace(/\^(\d{2,})/g, '^{$1}');
  return tex.trim();
}

function wrapMathRun(value: string, whole: string, offset: number): string {
  // "A. 64/25 B. 48/25": a trailing option letter before its "." is a label, not part of the formula.
  let run = whole;
  let label = '';
  const option = /\s+[A-D]$/.exec(run);
  if (option && /^[.．、]/.test(value.slice(offset + whole.length))) {
    label = run.slice(option.index);
    run = run.slice(0, option.index);
  }
  const trimmed = run.trim();
  if (trimmed.length < 2 || !MATH_SIGNAL.test(trimmed) || !/[A-Za-z0-9]/.test(trimmed)) return whole;
  // English words with no operator never reach here; refuse unbalanced brackets.
  if ((trimmed.match(/\(/g) ?? []).length !== (trimmed.match(/\)/g) ?? []).length) return whole;
  if ((trimmed.match(/\{/g) ?? []).length !== (trimmed.match(/\}/g) ?? []).length) return whole;
  const at = run.indexOf(trimmed);
  const lead = run.slice(0, at);
  const tail = run.slice(at + trimmed.length);
  return `${lead}$${toTex(trimmed)}$${tail}${label}`;
}

/**
 * Wrap plain-text formulas in model prose ("a_n = a_1 + (n-1)d", "(x-5)²-4",
 * "2x>8", "A={x|x>0}") in $...$ so they render with KaTeX. Text that already
 * has math delimiters is left alone; words, lone letters and list numbers never match.
 */
export function autoMathText(text: string): string {
  const value = text ?? '';
  if (!value || value.length > 8_000 || hasMathMarkup(value) || /[$\\]/.test(value)) return value;
  const parts: string[] = [];
  let i = 0;
  while (i < value.length) {
    if (!isMathAtom(value[i])) {
      parts.push(value[i]);
      i += 1;
      continue;
    }
    const end = scanMathRun(value, i);
    parts.push(wrapMathRun(value, value.slice(i, end), i));
    i = end;
  }
  return parts.join('');
}
