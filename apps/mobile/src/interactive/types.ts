/** A slider-driven widget the server builds from a problem (scripts/interactive_spec.py). */
export interface InteractiveParam {
  name: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface InteractiveOutput {
  label: string;
  kind: string;
  /** A parameter name or a number, for outputs evaluated at a point; versus: the slider compared against. */
  at?: string | number;
  /** For kind "formula": an expression in the parameters. */
  expr?: string;
}

export type InteractiveKind =
  | 'function' | 'unit_circle' | 'triangle' | 'vectors' | 'sequence' | 'conic'
  | 'line_circle' | 'distribution' | 'complex' | 'solid' | 'parallel' | 'dice' | 'combination' | 'data' | 'lp' | 'sets' | 'log_rules' | 'urn' | 'circle_angle' | 'arrange' | 'independent' | 'binomial_expand' | 'distribute' | 'sphere_section' | 'tangent' | 'series' | 'venn' | 'pick' | 'length_prob' | 'compare';

export interface InteractiveSpec {
  kind: InteractiveKind;
  title: string;
  params: InteractiveParam[];
  outputs: InteractiveOutput[];
  /** Variant of a kind: sss/sas, arithmetic/geometric, ellipse/hyperbola/parabola, binomial/normal, cuboid/cone,
   *  arrange: adjacent/apart/not_ends/not_first. */
  mode?: string;
  /** function: the expression in x and the parameters, and the x window. */
  expr?: string;
  x?: [number, number];
  marks?: string[];
  /** triangle (sas): the angle between the two given sides. */
  included?: 'A' | 'B' | 'C';
  /** conic: the axis the foci lie on. */
  axis?: 'x' | 'y';
  /** function: an inequality against 0 whose solution set is shaded ("<", "<=", ">", ">="). */
  inequality?: string;
  /** vectors: component expressions in the parameters, e.g. { ax: '24', ay: 'm', ... }. */
  /** complex: re and im as expressions in the parameters, e.g. { re: 'm-12', im: '3*m+4' }. */
  components?: Partial<Record<'ax' | 'ay' | 'bx' | 'by' | 're' | 'im', string>>;
  /** triangle (angles): the names of the two given angles; sets (system): the row names, e.g. ①②. */
  names?: string[];
  /** lp: rows [p, q, r] meaning p*x + q*y <= r, and the objective [p, q] of z = p*x + q*y. */
  constraints?: [number, number, number][];
  objective?: [number, number];
  /** sets: A and B as listed items or an interval. */
  sets?: Record<'A' | 'B', SetDescription>;
  /** binomial_expand: the two terms of (a·x^p + b·x^q)^n as [a, p] and [b, q]. */
  terms?: [[number, number], [number, number]];
  /** binomial_expand: a first factor c·x^e + … multiplying the binomial, as [c, e] pairs. */
  prefix?: [number, number][];
  /** pick: the numbers picked from; the mode is the rule, with target for sum_eq, diff_eq and prod_mult. */
  items?: number[];
  target?: number;
  /** series: a_(n+1) in a and n (next), a_n in n (term), or S_n in n (sum). */
  rule?: string;
  /** urn: the names of the two ball colours. */
  colors?: [string, string];
  source?: string;
  /** "away": the sliders start off the answer (an unknown to find, conditions to meet), not at the problem's values. */
  start?: 'away';
}

export interface SetDescription {
  /** outside: x < lo or x > hi (≤/≥ when closed), the two rays outside the roots. */
  type: 'list' | 'interval' | 'outside';
  items?: number[];
  lo?: number | null;
  hi?: number | null;
  lo_closed?: boolean;
  hi_closed?: boolean;
}

export type ParamValues = Record<string, number>;
