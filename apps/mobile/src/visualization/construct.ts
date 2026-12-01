/**
 * construct.ts —— 按"作图步骤"确定性地构造平面几何图形
 *
 * 模型像老师在黑板上作图一样，按顺序写出每个点/圆是怎么来的；
 * 每一步使用解析公式，并校验引用、退化情况和交点选择。
 *
 * 坐标：x 向右，y 向下（与屏幕一致），画布约定 0~100。
 * 角度：度，0° 向右，90° 向上（视觉逆时针为正）。
 */

export interface Pt { x: number; y: number }
export interface BuiltPoint extends Pt { id: string; label?: string }
export interface BuiltCircle { id: string; x: number; y: number; r: number }

/** 只负责"怎么画"的图元，不能再被后续步骤引用。sweepDeg 为正 = 视觉逆时针 */
export type BuiltShape =
    | { kind: 'arc'; cx: number; cy: number; r: number; startDeg: number; sweepDeg: number; sector: boolean; fill: boolean }
    | { kind: 'polygon'; points: Pt[]; fill: boolean }
    | { kind: 'line'; a: Pt; b: Pt; dashed: boolean }
    | { kind: 'angleMark'; vertex: Pt; startDeg: number; sweepDeg: number; r: number; right: boolean; label?: string };

export interface BuiltFigure { points: BuiltPoint[]; circles: BuiltCircle[]; shapes: BuiltShape[] }

/**
 * 直线的写法（凡是需要"一条线"的地方通用）：
 *  ['A','B'] 过两点 | {through, parallelTo:['A','B']} 平行线 | {through, perpendicularTo:['A','B']} 垂线
 *  {bisector:{vertex,from,to}} 角平分线 | {perpendicularBisector:['A','B']} 垂直平分线
 */
export type LineRef =
    | [string, string]
    | { through: string; parallelTo: [string, string] }
    | { through: string; perpendicularTo: [string, string] }
    | { bisector: { vertex: string; from: string; to: string } }
    | { perpendicularBisector: [string, string] };

type Named = { id: string; label?: string };
/** 先按 exclude/ray/beyond/side 过滤，再用 pick 选择；仍有歧义则失败。
 * 圆交圆 first = 圆心连线视觉左侧；直线交圆 first 沿方向参数较小。
 */
export type IntersectionSelection = {
    pick?: 'first' | 'second';
    exclude?: string;
    /** 射线起点及方向点，包含起点。 */
    ray?: [string, string];
    /** 沿 from → to 越过 to 的延长线，不包含 to。 */
    beyond?: [string, string];
    /** 有向直线的视觉左侧/右侧；边界不属于任一侧。 */
    side?: { line: [string, string]; value: 'left' | 'right' };
};
type Pick = IntersectionSelection;

export type ConstructionStep =
    | (Named & { op: 'free'; x: number; y: number })
    /** from + (to-from)*t：t=0.5 中点，t=2 关于 to 的对称点（对径点），t>1 延长线 */
    | (Named & { op: 'pointOnLine'; from: string; to: string; t: number })
    /** base + (b-a)：平行四边形、平移 */
    | (Named & { op: 'translate'; base: string; vec: [string, string] })
    | (Named & { op: 'rotate'; point: string; center: string; angle: number })
    /** 两线交点。垂足 = 线 与 过该点的垂线 的交点 */
    | (Named & Pick & { op: 'intersectLines'; l1: LineRef; l2: LineRef })
    | (Named & Pick & { op: 'intersectLineCircle'; line: LineRef; circle: string })
    | (Named & Pick & { op: 'intersectCircles'; c1: string; c2: string })
    | (Named & { op: 'pointOnCircle'; circle: string; angle: number })
    /** radius / through / tangentToLine 三选一（内切圆用 tangentToLine） */
    | { op: 'circle'; id: string; center: string; radius?: number; through?: string; tangentToLine?: LineRef }
    // ── 图元 ──
    /** 弧/扇形：半径 |center-from|，从 from 方向转到 to 方向（to 只取方向） */
    | { op: 'arc' | 'sector'; center: string; from: string; to: string; direction?: 'ccw' | 'cw'; fill?: boolean }
    | { op: 'polygon'; points: string[]; fill?: boolean }
    | { op: 'dashed' | 'segment'; from: string; to: string }
    /** right 不写则自动判断直角 */
    | { op: 'angleMark'; vertex: string; from: string; to: string; right?: boolean; label?: string };

// ───────── 工具 ─────────
const EPS = 1e-10;
// Length tolerances combine an absolute floor with local geometric scale.
const tolerance = (...lengths: number[]) => EPS + 1e-9 * Math.max(0, ...lengths.map(Math.abs));
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const angOf = (v: Pt) => (Math.atan2(-v.y, v.x) * 180) / Math.PI;
const mod360 = (x: number) => ((x % 360) + 360) % 360;
const fail = (msg: string): never => { throw new Error(msg); };
const unit = (v: Pt, what: string): Pt => {
    const n = Math.hypot(v.x, v.y);
    return n < EPS ? fail(`${what}: 零长度`) : { x: v.x / n, y: v.y / n };
};

/** 角标记：从 from 方向转到 to 方向的较小角；right 不写则自动判断直角 */
export function angleMarkShape(v: Pt, from: Pt, to: Pt, label?: string, right?: boolean): BuiltShape {
    const l = Math.min(dist(v, from), dist(v, to));
    if (l < EPS) fail('角的边长为 0');
    const st = angOf(sub(from, v));
    const d = mod360(angOf(sub(to, v)) - st + 180) - 180; // [-180,180)，取较小角
    if (right === true && Math.abs(Math.abs(d) - 90) >= 0.5) fail('不能为非直角强制添加直角标记');
    return {
        kind: 'angleMark', vertex: { x: v.x, y: v.y }, startDeg: st, sweepDeg: d, r: l * 0.18,
        right: right ?? Math.abs(Math.abs(d) - 90) < 0.5, label,
    };
}

// ───────── 构造 ─────────

/** 按步骤构造图形。失败返回 null，并在控制台说明是哪一步。 */
export function buildConstruction(steps: unknown): BuiltFigure | null {
    try { validateConstruction(steps); } catch (e) {
        console.warn('[construct]', (e as Error).message);
        return null;
    }
    if (!steps?.length) return null;
    const pts = new Map<string, BuiltPoint>();
    const circles = new Map<string, BuiltCircle>();
    const shapes: BuiltShape[] = [];

    const P = (id: string): BuiltPoint => pts.get(id) ?? fail(`点 ${id} 未定义（顺序不对或拼写错误）`);
    const C = (id: string): BuiltCircle => circles.get(id) ?? fail(`圆 ${id} 未定义`);
    const put = (id: string, p: Pt, label?: string) => {
        if (pts.has(id) || circles.has(id)) fail(`id ${id} 重复`);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) fail(`${id} 坐标无效`);
        pts.set(id, { id, x: p.x, y: p.y, label: label ?? id });
    };

    /** 任意直线写法 → 一点 + 单位方向 */
    const line = (ref: LineRef): { p: Pt; d: Pt } => {
        if (Array.isArray(ref)) return { p: P(ref[0]), d: unit(sub(P(ref[1]), P(ref[0])), '直线') };
        if ('parallelTo' in ref) {
            return { p: P(ref.through), d: unit(sub(P(ref.parallelTo[1]), P(ref.parallelTo[0])), '平行线') };
        }
        if ('perpendicularTo' in ref) {
            const d = unit(sub(P(ref.perpendicularTo[1]), P(ref.perpendicularTo[0])), '垂线');
            return { p: P(ref.through), d: { x: -d.y, y: d.x } };
        }
        if ('bisector' in ref) {
            const { vertex, from, to } = ref.bisector;
            const v = P(vertex);
            const u1 = unit(sub(P(from), v), '角平分线'), u2 = unit(sub(P(to), v), '角平分线');
            const s = add(u1, u2);
            return { p: v, d: Math.hypot(s.x, s.y) < 1e-6 ? { x: -u1.y, y: u1.x } : unit(s, '角平分线') };
        }
        const [a, b] = ref.perpendicularBisector.map(P);
        const d = unit(sub(b, a), '垂直平分线');
        return { p: mul(add(a, b), 0.5), d: { x: -d.y, y: d.x } };
    };

    const choose = (candidates: Pt[], s: Pick, scale: number): Pt => {
        const tol = tolerance(scale);
        let available = candidates.filter((p, i) =>
            candidates.findIndex(q => dist(p, q) <= tol) === i);
        if (s.exclude) {
            const excluded = P(s.exclude);
            if (!available.some(p => dist(p, excluded) <= tol)) fail('exclude 不是当前交点');
            available = available.filter(p => dist(p, excluded) > tol);
        }
        const filterAlong = (pair: [string, string], beyond: boolean) => {
            const a = P(pair[0]), b = P(pair[1]);
            const d = unit(sub(b, a), '交点方向条件');
            const origin = beyond ? b : a;
            available = available.filter(p => {
                const v = sub(p, origin);
                return Math.abs(cross(v, d)) <= tol &&
                    (beyond ? dot(v, d) > tol : dot(v, d) >= -tol);
            });
        };
        if (s.ray) filterAlong(s.ray, false);
        if (s.beyond) filterAlong(s.beyond, true);
        if (s.side) {
            const a = P(s.side.line[0]), b = P(s.side.line[1]);
            const d = unit(sub(b, a), '交点侧向条件');
            available = available.filter(p => {
                const value = cross(d, sub(p, a));
                return s.side!.value === 'left' ? value < -tol : value > tol;
            });
        }
        if (!available.length) fail('没有符合选择条件的交点（可能相切或排除后无第二交点）');
        if (s.pick === 'second') {
            if (available.length < 2) fail('只有一个交点，不能选择 second');
            return available[1];
        }
        if (available.length > 1 && !s.pick) fail('存在两个交点，必须明确选择条件或 pick');
        return available[0];
    };

    const exec = (s: ConstructionStep) => {
        switch (s.op) {
            case 'free':
                return put(s.id, s, s.label);
            case 'pointOnLine': {
                const a = P(s.from);
                return put(s.id, add(a, mul(sub(P(s.to), a), s.t)), s.label);
            }
            case 'translate':
                return put(s.id, add(P(s.base), sub(P(s.vec[1]), P(s.vec[0]))), s.label);
            case 'rotate': {
                const c = P(s.center), v = sub(P(s.point), c);
                const r = (s.angle * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
                return put(s.id, { x: c.x + v.x * co + v.y * si, y: c.y - v.x * si + v.y * co }, s.label);
            }
            case 'intersectLines': {
                const l1 = line(s.l1), l2 = line(s.l2);
                const den = cross(l1.d, l2.d);
                if (Math.abs(den) < 1e-9) fail('两直线平行，没有交点');
                const p = add(l1.p, mul(l1.d, cross(sub(l2.p, l1.p), l2.d) / den));
                return put(s.id, choose([p], s, dist(l1.p, l2.p)), s.label);
            }
            case 'intersectLineCircle': {
                const l = line(s.line), c = C(s.circle);
                // Project the center onto the line first to avoid b²-|f|² cancellation.
                const f = sub(c, l.p), along = dot(f, l.d);
                const signedDistance = cross(f, l.d), distance = Math.abs(signedDistance);
                const tol = tolerance(c.r, distance);
                if (distance > c.r + tol) fail('直线与圆没有交点');
                const foot = add(l.p, mul(l.d, along));
                const q = Math.sqrt(Math.max(0, (c.r - distance) * (c.r + distance)));
                const candidates = [sub(foot, mul(l.d, q)), add(foot, mul(l.d, q))];
                for (const p of candidates) {
                    if (Math.abs(dist(p, c) - c.r) > tol ||
                        Math.abs(cross(sub(p, l.p), l.d)) > tol) fail('直线圆交点数值校验失败');
                }
                return put(s.id, choose(candidates, s, c.r), s.label);
            }
            case 'intersectCircles': {
                const c1 = C(s.c1), c2 = C(s.c2), d = dist(c1, c2);
                if (d < EPS) fail('两圆同心');
                const tol = tolerance(d, c1.r, c2.r);
                if (d > c1.r + c2.r + tol || d < Math.abs(c1.r - c2.r) - tol) fail('两圆没有交点');
                const u = mul(sub(c2, c1), 1 / d);
                const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
                const h = Math.sqrt(Math.max(0, c1.r * c1.r - a * a));
                const base = add(c1, mul(u, a)), n = { x: u.y, y: -u.x }; // 视觉左侧
                const candidates = [add(base, mul(n, h)), sub(base, mul(n, h))];
                for (const p of candidates) {
                    if (Math.abs(dist(p, c1) - c1.r) > tol ||
                        Math.abs(dist(p, c2) - c2.r) > tol) fail('两圆交点数值校验失败');
                }
                return put(s.id, choose(candidates, s, Math.max(c1.r, c2.r)), s.label);
            }
            case 'pointOnCircle': {
                const c = C(s.circle), r = (s.angle * Math.PI) / 180;
                return put(s.id, { x: c.x + c.r * Math.cos(r), y: c.y - c.r * Math.sin(r) }, s.label);
            }
            case 'circle': {
                const o = P(s.center);
                const l = s.tangentToLine ? line(s.tangentToLine) : null;
                const r = s.radius ?? (s.through ? dist(o, P(s.through)) : l ? Math.abs(cross(sub(o, l.p), l.d)) : NaN);
                if (!(r > EPS) || !Number.isFinite(r)) fail('圆需要有效的 radius / through / tangentToLine');
                if (pts.has(s.id) || circles.has(s.id)) fail(`id ${s.id} 重复`);
                circles.set(s.id, { id: s.id, x: o.x, y: o.y, r });
                return;
            }
            case 'arc':
            case 'sector': {
                const o = P(s.center), r = dist(o, P(s.from));
                if (r < EPS || dist(o, P(s.to)) < EPS) fail('弧的起止方向不能为零');
                const st = angOf(sub(P(s.from), o)), en = angOf(sub(P(s.to), o));
                const sweep = s.direction === 'cw' ? -mod360(st - en) : mod360(en - st);
                if (Math.abs(sweep) < 1e-6) fail('起止方向相同');
                shapes.push({ kind: 'arc', cx: o.x, cy: o.y, r, startDeg: st, sweepDeg: sweep, sector: s.op === 'sector', fill: !!s.fill });
                return;
            }
            case 'polygon':
                if (s.points.length < 3) fail('多边形至少 3 个点');
                shapes.push({ kind: 'polygon', points: s.points.map((id) => ({ x: P(id).x, y: P(id).y })), fill: !!s.fill });
                return;
            case 'segment':
            case 'dashed':
                if (dist(P(s.from), P(s.to)) < EPS) fail('线段长度为零');
                shapes.push({ kind: 'line', a: { ...P(s.from) }, b: { ...P(s.to) }, dashed: s.op === 'dashed' });
                return;
            case 'angleMark':
                shapes.push(angleMarkShape(P(s.vertex), P(s.from), P(s.to), s.label, s.right));
                return;
            default:
                fail('未知作图操作');
        }
    };

    try {
        steps.forEach((s, i) => {
            try { exec(s); } catch (e) {
                throw new Error(`step ${i} (${s.op} ${(s as { id?: string }).id ?? ''}): ${(e as Error).message}`);
            }
        });
    } catch (e) {
        console.warn('[construct]', (e as Error).message);
        return null;
    }
    // Reject overflow in derived geometry as well as in input coordinates.
    const finiteTree = (v: unknown): boolean => {
        if (typeof v === 'number') return Number.isFinite(v);
        if (Array.isArray(v)) return v.every(finiteTree);
        if (v && typeof v === 'object') return Object.values(v).every(finiteTree);
        return true;
    };
    const figure = { points: [...pts.values()], circles: [...circles.values()], shapes };
    if (!finiteTree(figure)) {
        console.warn('[construct] 构造结果存在非有限数值');
        return null;
    }
    return figure;
}

// ───────── 归一化 ─────────

/** 图元占据的点，用于算包围盒（角标记很小，忽略） */
function extent(sh: BuiltShape): Pt[] {
    if (sh.kind === 'polygon') return sh.points;
    if (sh.kind === 'line') return [sh.a, sh.b];
    if (sh.kind === 'angleMark') return [
        { x: sh.vertex.x - sh.r, y: sh.vertex.y - sh.r },
        { x: sh.vertex.x + sh.r, y: sh.vertex.y + sh.r },
    ];
    if (sh.kind !== 'arc') return [];
    const angles = [sh.startDeg, sh.startDeg + sh.sweepDeg];
    for (const angle of [0, 90, 180, 270]) {
        const delta = sh.sweepDeg >= 0 ? mod360(angle - sh.startDeg) : mod360(sh.startDeg - angle);
        if (delta <= Math.abs(sh.sweepDeg) + EPS) angles.push(angle);
    }
    const out: Pt[] = sh.sector ? [{ x: sh.cx, y: sh.cy }] : [];
    for (const angle of angles) {
        const a = angle * Math.PI / 180;
        out.push({ x: sh.cx + sh.r * Math.cos(a), y: sh.cy - sh.r * Math.sin(a) });
    }
    return out;
}

/** 等比缩放并居中到 0~100 画布；点、圆、图元共用同一变换，相对位置不会错开 */
export function normalizeFigure(fig: BuiltFigure, canvas = 100, margin = 10): BuiltFigure {
    if (!Number.isFinite(canvas) || !Number.isFinite(margin) || canvas <= 0 ||
        margin < 0 || 2 * margin >= canvas) throw new Error('画布或边距无效');
    const all: Pt[] = [
        ...fig.points,
        ...fig.circles.flatMap((c) => [{ x: c.x - c.r, y: c.y - c.r }, { x: c.x + c.r, y: c.y + c.r }]),
        ...fig.shapes.flatMap(extent),
    ];
    if (!all.length && !fig.shapes.length) return { points: [], circles: [], shapes: [] };
    if (!all.length || all.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        throw new Error('图形包围盒无效');
    }
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
    if (!Number.isFinite(w) || !Number.isFinite(h)) throw new Error('图形范围溢出');
    const inner = canvas - margin * 2, k = inner / (Math.max(w, h) || 1);
    const ox = margin + (inner - w * k) / 2, oy = margin + (inner - h * k) / 2;
    const tp = (p: Pt): Pt => ({ x: ox + (p.x - minX) * k, y: oy + (p.y - minY) * k });

    return {
        points: fig.points.map((p) => ({ ...p, ...tp(p) })),
        circles: fig.circles.map((c) => ({ ...c, ...tp(c), r: c.r * k })),
        shapes: fig.shapes.map((sh): BuiltShape => {
            if (sh.kind === 'arc') { const c = tp({ x: sh.cx, y: sh.cy }); return { ...sh, cx: c.x, cy: c.y, r: sh.r * k }; }
            if (sh.kind === 'polygon') return { ...sh, points: sh.points.map(tp) };
            if (sh.kind === 'line') return { ...sh, a: tp(sh.a), b: tp(sh.b) };
            return { ...sh, vertex: tp(sh.vertex), r: sh.r * k };
        }),
    };
}
/** Validate untrusted JSON before execution. Types alone do not validate LLM output. */
export function validateConstruction(value: unknown): asserts value is ConstructionStep[] {
    const object = (v: unknown): Record<string, unknown> => {
        if (!v || typeof v !== 'object' || Array.isArray(v)) fail('需要对象');
        return v as Record<string, unknown>;
    };
    const id = (v: unknown) => { if (typeof v !== 'string' || !v.trim()) fail('需要非空 id'); };
    const num = (v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v)) fail('需要有限数值'); };
    const pair = (v: unknown) => {
        if (!Array.isArray(v) || v.length !== 2) fail('需要两个点的 id');
        (v as unknown[]).forEach(id);
    };
    const lineRef = (v: unknown) => {
        if (Array.isArray(v)) { pair(v); return; }
        const r = object(v);
        const keys = ['parallelTo', 'perpendicularTo', 'bisector', 'perpendicularBisector']
            .filter(k => r[k] !== undefined);
        if (keys.length !== 1) fail('直线定义必须且只能选择一种');
        const k = keys[0];
        if (k === 'bisector') {
            const b = object(r[k]); ['vertex', 'from', 'to'].forEach(f => id(b[f]));
        } else if (k === 'perpendicularBisector') pair(r[k]);
        else { id(r.through); pair(r[k]); }
    };
    if (!Array.isArray(value) || !value.length || value.length > 1000) fail('步骤需要为非空数组，最多1000步');
    for (const [i, raw] of (value as unknown[]).entries()) {
        try {
            const s = object(raw);
            if (s.label !== undefined && typeof s.label !== 'string') fail('label 需要字符串');
            for (const key of ['fill','right']) if (s[key] !== undefined && typeof s[key] !== 'boolean') fail(`${key} 需要布尔值`);
            switch (s.op) {
                case 'free': id(s.id); num(s.x); num(s.y); break;
                case 'pointOnLine': id(s.id); id(s.from); id(s.to); num(s.t); break;
                case 'translate': id(s.id); id(s.base); pair(s.vec); break;
                case 'rotate': id(s.id); id(s.point); id(s.center); num(s.angle); break;
                case 'intersectLines': id(s.id); lineRef(s.l1); lineRef(s.l2); break;
                case 'intersectLineCircle': id(s.id); lineRef(s.line); id(s.circle); break;
                case 'intersectCircles': id(s.id); id(s.c1); id(s.c2); break;
                case 'pointOnCircle': id(s.id); id(s.circle); num(s.angle); break;
                case 'circle': {
                    id(s.id); id(s.center);
                    const sources = ['radius','through','tangentToLine'].filter(k => s[k] !== undefined);
                    if (sources.length !== 1) fail('圆的 radius / through / tangentToLine 必须三选一');
                    if (s.radius !== undefined) { num(s.radius); if ((s.radius as number) <= EPS) fail('半径太小或非正'); }
                    if (s.through !== undefined) id(s.through);
                    if (s.tangentToLine !== undefined) lineRef(s.tangentToLine);
                    break;
                }
                case 'arc': case 'sector':
                    id(s.center); id(s.from); id(s.to);
                    if (s.direction !== undefined && !['cw','ccw'].includes(s.direction as string)) fail('direction 需要 cw/ccw');
                    break;
                case 'polygon':
                    if (!Array.isArray(s.points) || s.points.length < 3) fail('多边形需要至少三个点');
                    (s.points as unknown[]).forEach(id); break;
                case 'segment': case 'dashed': id(s.from); id(s.to); break;
                case 'angleMark': id(s.vertex); id(s.from); id(s.to); break;
                default: fail(`未知 op: ${String(s.op)}`);
            }
            if (['intersectLines','intersectLineCircle','intersectCircles'].includes(s.op as string)) {
                if (s.pick !== undefined && s.pick !== 'first' && s.pick !== 'second') fail('pick 需要 first/second');
                if (s.exclude !== undefined) id(s.exclude);
                if (s.ray !== undefined) pair(s.ray);
                if (s.beyond !== undefined) pair(s.beyond);
                if (s.side !== undefined) {
                    const side = object(s.side); pair(side.line);
                    if (side.value !== 'left' && side.value !== 'right') fail('side.value 需要 left/right');
                }
            }
        } catch (e) { fail(`step ${i}: ${(e as Error).message}`); }
    }
}
