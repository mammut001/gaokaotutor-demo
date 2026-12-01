import type { NumberLineVisualization, QuadraticVisualization, GeometryVisualization } from './types';
import { angleMarkShape, buildConstruction, normalizeFigure } from './construct';
import type { BuiltFigure, BuiltShape } from './construct';

export interface GraphPoint {
    left: number;
    top: number;
}

export interface QuadraticGraphLayout {
    samples: GraphPoint[];
    xAxisTop: number | null;
    yAxisLeft: number | null;
    vertexLeft: number;
    vertexTop: number;
}

export interface NumberLineLayout {
    start: number;
    end: number;
    lowerPosition?: number;
    upperPosition?: number;
}

function isFiniteNumber(value: number | undefined): value is number {
    return value !== undefined && Number.isFinite(value);
}

function clampPercent(value: number): number {
    return Math.min(100, Math.max(0, value));
}

function position(value: number, min: number, max: number): number | null {
    const span = max - min;
    if (!Number.isFinite(span) || span <= 0) return null;
    const result = ((value - min) / span) * 100;
    return Number.isFinite(result) ? clampPercent(result) : null;
}

export function calculateQuadraticGraphLayout(
    spec: QuadraticVisualization,
): QuadraticGraphLayout | null {
    if (![spec.a, spec.b, spec.c, spec.vertexX, spec.vertexY].every(Number.isFinite)) return null;
    const xMin = spec.vertexX - 5;
    const xMax = spec.vertexX + 5;
    if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMax <= xMin) return null;

    const samples = Array.from({ length: 41 }, (_, index) => {
        const x = xMin + ((xMax - xMin) * index) / 40;
        const y = spec.a * x * x + spec.b * x + spec.c;
        return { x, y };
    });
    if (samples.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) return null;
    const ys = samples.map((point) => point.y);
    let yMin = Math.min(...ys, spec.vertexY, 0);
    let yMax = Math.max(...ys, spec.vertexY, 0);
    const pad = Math.max((yMax - yMin) * 0.08, 1);
    yMin -= pad;
    yMax += pad;
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) return null;

    const graphSamples: GraphPoint[] = [];
    for (const point of samples) {
        const left = position(point.x, xMin, xMax);
        const top = position(yMax - point.y, 0, yMax - yMin);
        if (left === null || top === null) return null;
        graphSamples.push({ left, top });
    }
    const vertexLeft = position(spec.vertexX, xMin, xMax);
    const vertexTop = position(yMax - spec.vertexY, 0, yMax - yMin);
    if (vertexLeft === null || vertexTop === null) return null;
    const xAxisTop = yMin <= 0 && yMax >= 0 ? position(yMax, 0, yMax - yMin) : null;
    const yAxisLeft = xMin <= 0 && xMax >= 0 ? position(-xMin, 0, xMax - xMin) : null;
    return { samples: graphSamples, xAxisTop, yAxisLeft, vertexLeft, vertexTop };
}

export function calculateNumberLineLayout(spec: NumberLineVisualization): NumberLineLayout | null {
    const lower = spec.lower;
    const upper = spec.upper;
    if (!isFiniteNumber(lower) && !isFiniteNumber(upper)) return null;
    if (isFiniteNumber(lower) && isFiniteNumber(upper) && lower > upper) return null;

    if (isFiniteNumber(lower) && isFiniteNumber(upper)) {
        const min = lower - 2;
        const max = upper + 2;
        const lowerPosition = position(lower, min, max);
        const upperPosition = position(upper, min, max);
        if (lowerPosition !== null && upperPosition !== null) {
            return { start: lowerPosition, end: upperPosition, lowerPosition, upperPosition };
        }
        return { start: 25, end: 75, lowerPosition: 25, upperPosition: 75 };
    }

    if (isFiniteNumber(lower)) {
        const lowerPosition = position(lower, lower - 2, lower + 6) ?? 25;
        return { start: lowerPosition, end: 100, lowerPosition };
    }
    const upperPosition = position(upper as number, (upper as number) - 6, (upper as number) + 2) ?? 75;
    return { start: 0, end: upperPosition, upperPosition };
}

export interface GeometryLayoutPoint {
    id: string;
    x: number;
    y: number;
    label?: string;
}


/** Both geometry paths produce drawable shapes in the same 0~100 canvas. */
export interface GeometryLayout {
    points: GeometryLayoutPoint[];
    circles: { id: string; x: number; y: number; r: number }[];
    shapes: BuiltShape[];
}

type PointMap = Map<string, GeometryLayoutPoint>;

const EPS = 1e-3;

function angleAt(
    v: GeometryLayoutPoint,
    a: GeometryLayoutPoint,
    b: GeometryLayoutPoint,
) {
    const ax = a.x - v.x;
    const ay = a.y - v.y;
    const bx = b.x - v.x;
    const by = b.y - v.y;

    const cos =
        (ax * bx + ay * by) /
        (Math.hypot(ax, ay) * Math.hypot(bx, by));

    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

function verify(spec: GeometryVisualization, points: PointMap) {
    for (const a of spec.angles ?? []) {
        if (!Number.isFinite(a.value)) continue;

        const v = points.get(a.vertex);
        const p = points.get(a.from);
        const q = points.get(a.to);

        if (!v || !p || !q || Math.abs(angleAt(v, p, q) - a.value!) > 0.5) {
            return false;
        }
    }

    const checkRelation = (
        relation: { first: [string, string]; second: [string, string] },
        perpendicular: boolean,
    ) => {
        const [a, b] = relation.first.map((id) => points.get(id)!);
        const [c, d] = relation.second.map((id) => points.get(id)!);
        if (!a || !b || !c || !d) return false;

        const ux = b.x - a.x;
        const uy = b.y - a.y;
        const vx = d.x - c.x;
        const vy = d.y - c.y;
        const denom = Math.hypot(ux, uy) * Math.hypot(vx, vy);
        if (denom < EPS) return false;

        const error = perpendicular
            ? Math.abs(ux * vx + uy * vy) / denom
            : Math.abs(ux * vy - uy * vx) / denom;

        return error < EPS;
    };

    return (
        (spec.parallel ?? []).every((r) => checkRelation(r, false)) &&
        (spec.perpendicular ?? []).every((r) => checkRelation(r, true))
    );
}



// ---------- 通用最小二乘求解器 (Levenberg-Marquardt) ----------
function solveLinear(A: number[][], b: number[]): number[] | null {
    const n = b.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let i = 0; i < n; i++) {
        let p = i;
        for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
        if (Math.abs(M[p][i]) < 1e-12) return null;
        [M[i], M[p]] = [M[p], M[i]];
        for (let r = i + 1; r < n; r++) {
            const f = M[r][i] / M[i][i];
            for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c];
        }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        let s = M[i][n];
        for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c];
        x[i] = s / M[i][i];
    }
    return x;
}

function leastSquares(
    x0: number[],
    residuals: (x: number[]) => number[],
    maxIter = 200,
): { x: number[]; cost: number } {
    const n = x0.length;
    let x = x0.slice();
    let r = residuals(x);
    let cost = r.reduce((s, v) => s + v * v, 0);
    let lambda = 1e-2;

    for (let iter = 0; iter < maxIter && cost > 1e-14; iter++) {
        // 数值雅可比矩阵：每个坐标动一点点，看每个误差怎么变
        const h = 1e-6;
        const J: number[][] = r.map(() => new Array(n).fill(0));
        for (let j = 0; j < n; j++) {
            const xp = x.slice();
            xp[j] += h;
            const rp = residuals(xp);
            for (let i = 0; i < r.length; i++) J[i][j] = (rp[i] - r[i]) / h;
        }
        const A = Array.from({ length: n }, () => new Array(n).fill(0));
        const g = new Array(n).fill(0);
        for (let i = 0; i < r.length; i++)
            for (let a = 0; a < n; a++) {
                g[a] += J[i][a] * r[i];
                for (let b = 0; b < n; b++) A[a][b] += J[i][a] * J[i][b];
            }

        let improved = false;
        for (let t = 0; t < 10; t++) {
            const D = A.map((row, i) => row.map((v, j) => (i === j ? v + lambda * (v + 1e-9) : v)));
            const dx = solveLinear(D, g.map((v) => -v));
            if (dx) {
                const xn = x.map((v, i) => v + dx[i]);
                const rn = residuals(xn);
                const cn = rn.reduce((s, v) => s + v * v, 0);
                if (cn < cost) {
                    x = xn; r = rn; cost = cn;
                    lambda = Math.max(lambda / 3, 1e-9);
                    improved = true;
                    break;
                }
            }
            lambda *= 4;
        }
        if (!improved) break;
    }
    return { x, cost };
}


export function calculateGeometryLayout(
    spec: GeometryVisualization,
): GeometryLayout | null {
    if (spec.construction !== undefined) {
        const built = buildConstruction(spec.construction);
        return built ? normalizeLayout(built) : null;
    }
    const points = spec.points.map((p) => ({ ...p }));
    if (!points.length || points.some((p) => !p.id || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        console.warn('[geo] invalid points', JSON.stringify(spec.points));
        return null;
    }
    const index = new Map(points.map((p, i) => [p.id, i]));

    // 所有被引用的点必须存在
    const ids = [
        ...(spec.angles ?? []).flatMap((a) => [a.vertex, a.from, a.to]),
        ...(spec.parallel ?? []).flatMap((r) => [...r.first, ...r.second]),
        ...(spec.perpendicular ?? []).flatMap((r) => [...r.first, ...r.second]),
    ];
    if (ids.some((id) => !index.has(id))) {
        console.warn('[geo] missing ids', ids.filter((id) => !index.has(id)));
        return null;
    }
    // 圆
    const circleIds = new Set((spec.circles ?? []).map((c) => c.id));
    const extraIds = [
        ...(spec.circles ?? []).flatMap((c) => [c.center, c.through]),
        ...(spec.onCircle ?? []).map((o) => o.point),
        ...(spec.onLine ?? []).flatMap((o) => [o.point, ...o.line]),
        ...(spec.midpoints ?? []).flatMap((m) => [m.point, ...m.of]),
    ];
    if (extraIds.some((id) => !index.has(id))) return null;
    if ((spec.onCircle ?? []).some((o) => !circleIds.has(o.circle))) return null;

    const x0 = points.flatMap((p) => [p.x, p.y]);
    const P = (x: number[], id: string) => {
        const i = index.get(id)!;
        return { x: x[2 * i], y: x[2 * i + 1] };
    };
    const vec = (x: number[], [a, b]: [string, string]) => {
        const p = P(x, a), q = P(x, b);
        return { x: q.x - p.x, y: q.y - p.y };
    };

    // 所有数学约束的误差，全为 0 就是完全满足
    const constraintResiduals = (x: number[]) => {
        const r: number[] = [];
        for (const a of spec.angles ?? []) {
            if (!Number.isFinite(a.value)) continue;
            const v = P(x, a.vertex), p = P(x, a.from), q = P(x, a.to);
            const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
            const n = Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-9;
            r.push((ax * bx + ay * by) / n - Math.cos((a.value! * Math.PI) / 180));
        }
        for (const rel of spec.parallel ?? []) {
            const u = vec(x, rel.first), w = vec(x, rel.second);
            const n = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y) + 1e-9;
            r.push((u.x * w.y - u.y * w.x) / n);
        }
        for (const rel of spec.perpendicular ?? []) {
            const u = vec(x, rel.first), w = vec(x, rel.second);
            const n = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y) + 1e-9;
            r.push((u.x * w.x + u.y * w.y) / n);
        }

        const circleById = new Map((spec.circles ?? []).map((c) => [c.id, c]));
        for (const oc of spec.onCircle ?? []) {
            const c = circleById.get(oc.circle)!;
            const o = P(x, c.center), t = P(x, c.through), p = P(x, oc.point);
            const R = Math.hypot(t.x - o.x, t.y - o.y);
            r.push((Math.hypot(p.x - o.x, p.y - o.y) - R) / (R + 1e-9));
        }
        for (const ol of spec.onLine ?? []) {
            const a = P(x, ol.line[0]), b = P(x, ol.line[1]), p = P(x, ol.point);
            const len = Math.hypot(b.x - a.x, b.y - a.y) + 1e-9;
            r.push(((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / (len * len));
        }
        for (const mp of spec.midpoints ?? []) {
            const m = P(x, mp.point), a = P(x, mp.of[0]), b = P(x, mp.of[1]);
            const s = Math.hypot(b.x - a.x, b.y - a.y) + 1e-9;
            r.push((m.x - (a.x + b.x) / 2) / s, (m.y - (a.y + b.y) / 2) / s);
        }
        return r;
    };

    // 第一轮：加一个很弱的"别离模型原始位置太远"的软约束，
    // 防止图整体漂移、旋转或塌缩，并让解落在模型原本想要的构型附近
    const ANCHOR = 0.003;
    const pass1 = leastSquares(x0, (x) => [
        ...constraintResiduals(x),
        ...x.map((v, i) => ANCHOR * (v - x0[i])),
    ]);
    // 第二轮：去掉软约束，只剩数学约束，把误差压到最低
    const pass2 = leastSquares(pass1.x, constraintResiduals);

    pass2.x.forEach((v, i) => {
        if (i % 2 === 0) points[i / 2].x = v;
        else points[(i - 1) / 2].y = v;
    });

    const map: PointMap = new Map(points.map((p) => [p.id, p]));
    // Check every constraint family, even when angles and line relations pass.
    const errors = constraintResiduals(pass2.x);
    if (!pass2.x.every(Number.isFinite) || !verify(spec, map) ||
        errors.some((error) => !Number.isFinite(error) || Math.abs(error) > EPS)) {
        console.warn('[geo] constraints failed');
        return null;
    }

    const circles = (spec.circles ?? []).map((c) => {
        const o = map.get(c.center)!, t = map.get(c.through)!;
        return { id: c.id, x: o.x, y: o.y, r: Math.hypot(t.x - o.x, t.y - o.y) };
    });
    if (circles.some((circle) => !Number.isFinite(circle.r) || circle.r < EPS)) {
        console.warn('[geo] degenerate circle');
        return null;
    }
    // Draw segments and angle marks as shapes so both paths share one renderer.
    const shapes: BuiltShape[] = [];
    for (const s of spec.segments ?? []) {
        const a = map.get(s.from), b = map.get(s.to);
        if (a && b && Math.hypot(b.x - a.x, b.y - a.y) > EPS) {
            shapes.push({ kind: 'line', a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, dashed: false });
        }
    }
    for (const a of spec.angles ?? []) {
        try {
            shapes.push(angleMarkShape(map.get(a.vertex)!, map.get(a.from)!, map.get(a.to)!, a.label));
        } catch {
            // A degenerate angle mark is decoration only; keep the rest of the figure.
        }
    }
    return normalizeLayout({ points, circles, shapes });
}

/** 等比缩放并居中到 0~100 画布 */
function normalizeLayout(figure: BuiltFigure): GeometryLayout | null {
    try {
        return normalizeFigure(figure);
    } catch (error) {
        console.warn('[geo] normalization failed', error);
        return null;
    }
}