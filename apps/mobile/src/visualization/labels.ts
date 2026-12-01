import type { Pt } from './construct';
import type { GeometryLayout } from './layout';

/** Distance from a point to its label centre, in 0~100 canvas units (~14px on a 320px canvas). */
const LABEL_DISTANCE = 4.6;
/** How close (canvas units) a point must be to a line or circle to count as lying on it. */
const ON_TOL = 0.6;
const STEPS = 36;

const angleTo = (from: Pt, to: Pt) => Math.atan2(to.y - from.y, to.x - from.x);
const angularGap = (a: number, b: number) => {
    const d = Math.abs(a - b) % (2 * Math.PI);
    return d > Math.PI ? 2 * Math.PI - d : d;
};

/** Directions (screen radians, y down) along which something is drawn through point p. */
function blockedDirections(p: Pt, layout: GeometryLayout): number[] {
    const out: number[] = [];
    const segment = (a: Pt, b: Pt) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < ON_TOL) return;
        const ta = Math.hypot(p.x - a.x, p.y - a.y), tb = Math.hypot(p.x - b.x, p.y - b.y);
        if (ta < ON_TOL) return void out.push(angleTo(a, b));
        if (tb < ON_TOL) return void out.push(angleTo(b, a));
        const cross = ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
        const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len);
        if (Math.abs(cross) < ON_TOL && t > 0 && t < 1) out.push(angleTo(p, a), angleTo(p, b));
    };
    const round = (c: Pt, r: number) => {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (Math.abs(d - r) >= ON_TOL) return;
        const radial = angleTo(c, p);
        out.push(radial + Math.PI / 2, radial - Math.PI / 2);
    };
    for (const c of layout.circles) round(c, c.r);
    for (const s of layout.shapes) {
        if (s.kind === 'line') segment(s.a, s.b);
        else if (s.kind === 'polygon') s.points.forEach((a, i) => segment(a, s.points[(i + 1) % s.points.length]));
        else if (s.kind === 'arc') round({ x: s.cx, y: s.cy }, s.r);
        else if (s.kind === 'angleMark' && Math.hypot(p.x - s.vertex.x, p.y - s.vertex.y) < ON_TOL) {
            // Keep the angle's own label slot (its bisector) free as well.
            const mid = ((s.startDeg + s.sweepDeg / 2) * Math.PI) / 180;
            out.push(Math.atan2(-Math.sin(mid), Math.cos(mid)));
        }
    }
    return out;
}

/**
 * Pick a label position for every point: the direction with the widest clearance from
 * incident lines and circles, nudged outward from the figure and away from other points.
 */
export function placePointLabels(layout: GeometryLayout): Map<string, Pt> {
    const { points, circles } = layout;
    const n = points.length || 1;
    const centroid = circles.length === 1
        ? circles[0]
        : { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
    const placed = new Map<string, Pt>();
    for (const p of points) {
        const blocked = blockedDirections(p, layout);
        const away = Math.hypot(p.x - centroid.x, p.y - centroid.y) > ON_TOL ? angleTo(centroid, p) : -Math.PI / 4;
        let best = { score: -Infinity, at: { x: p.x, y: p.y - LABEL_DISTANCE } };
        for (let i = 0; i < STEPS; i++) {
            const dir = (i / STEPS) * 2 * Math.PI;
            const at = { x: p.x + LABEL_DISTANCE * Math.cos(dir), y: p.y + LABEL_DISTANCE * Math.sin(dir) };
            const clearance = blocked.reduce((m, b) => Math.min(m, angularGap(dir, b)), Math.PI / 2);
            let score = clearance / (Math.PI / 2) + 0.3 * Math.cos(angularGap(dir, away));
            for (const q of points) {
                if (q !== p && Math.hypot(at.x - q.x, at.y - q.y) < LABEL_DISTANCE) score -= 1;
            }
            for (const other of placed.values()) {
                if (Math.hypot(at.x - other.x, at.y - other.y) < LABEL_DISTANCE) score -= 1;
            }
            if (at.x < 2 || at.x > 98 || at.y < 3 || at.y > 98) score -= 0.5;
            if (score > best.score) best = { score, at };
        }
        placed.set(p.id, best.at);
    }
    return placed;
}
