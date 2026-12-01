import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import type { GeometryVisualization } from '../visualization/types';
import { calculateGeometryLayout } from '../visualization/layout';
import { placePointLabels } from '../visualization/labels';
import type { BuiltShape, Pt } from '../visualization/construct';

// The SVG and container use the same aspect ratio; no extra square inset.
const SIZE = 320;
const COLOR = '#222';
const FILL = '#e8eff8';
const STROKE = 1.8;
const UNIT = SIZE / 100;
const mapX = (x: number) => x * UNIT;
const mapY = (y: number) => y * UNIT;
const mapR = (r: number) => r * UNIT;
const xy = (p: Pt) => `${mapX(p.x)} ${mapY(p.y)}`;
const polar = (center: Pt, r: number, angle: number): Pt => {
    const a = angle * Math.PI / 180;
    return { x: center.x + r * Math.cos(a), y: center.y - r * Math.sin(a) };
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Positive construction angles are visually CCW; SVG uses sweep-flag 0. */
function arcPath(center: Pt, r: number, start: number, sweep: number, sector = false): string {
    const first = polar(center, r, start);
    let d = sector ? `M ${xy(center)} L ${xy(first)}` : `M ${xy(first)}`;
    // Split into <=180-degree arcs, including full-circle sweeps.
    const parts = Math.max(1, Math.ceil(Math.abs(sweep) / 180));
    for (let i = 1; i <= parts; i++) {
        const end = polar(center, r, start + sweep * i / parts);
        d += ` A ${mapR(r)} ${mapR(r)} 0 0 ${sweep >= 0 ? 0 : 1} ${xy(end)}`;
    }
    return sector ? `${d} Z` : d;
}

function renderShape(shape: BuiltShape, key: string): React.ReactNode {
    switch (shape.kind) {
        case 'line':
            return <Line key={key} x1={mapX(shape.a.x)} y1={mapY(shape.a.y)}
                x2={mapX(shape.b.x)} y2={mapY(shape.b.y)} stroke={COLOR}
                strokeWidth={STROKE} strokeDasharray={shape.dashed ? '6 4' : undefined} />;
        case 'polygon':
            return <Polygon key={key} points={shape.points.map(p => `${mapX(p.x)},${mapY(p.y)}`).join(' ')}
                stroke={COLOR} strokeWidth={STROKE} fill={shape.fill ? FILL : 'none'} />;
        case 'arc':
            return <Path key={key} d={arcPath({x:shape.cx,y:shape.cy}, shape.r,
                shape.startDeg, shape.sweepDeg, shape.sector)} stroke={COLOR}
                strokeWidth={STROKE} fill={shape.fill ? FILL : 'none'} />;
        case 'angleMark': {
            const {vertex:v, startDeg:start, sweepDeg:sweep} = shape;
            // Angle marks are annotations: keep their screen size readable.
            const radius = clamp(mapR(shape.r), 9, 14) / UNIT;
            let d: string;
            if (shape.right) {
                const a = polar(v, radius, start), b = polar(v, radius, start + sweep);
                const corner = {x:a.x+b.x-v.x, y:a.y+b.y-v.y};
                d = `M ${xy(a)} L ${xy(corner)} L ${xy(b)}`;
            } else d = arcPath(v, radius, start, sweep);
            // Narrow angles need the label farther out so it clears both rays.
            const labelDistance = radius + (Math.abs(sweep) < 40 ? 9 : 6);
            const label = polar(v, labelDistance, start + sweep / 2);
            return <React.Fragment key={key}>
                <Path d={d} stroke={COLOR} strokeWidth={1.4} fill="none" />
                {shape.label ? <SvgText x={clamp(mapX(label.x), 10, SIZE - 10)}
                    y={clamp(mapY(label.y) + 4, 14, SIZE - 4)}
                    fontSize={12} textAnchor="middle" fill={COLOR}>{shape.label}</SvgText> : null}
            </React.Fragment>;
        }
    }
}

export function GeometryDiagram({spec}: {spec: GeometryVisualization}) {
    const layout = React.useMemo(() => calculateGeometryLayout(spec), [spec]);
    const labels = React.useMemo(() => layout ? placePointLabels(layout) : new Map<string, Pt>(), [layout]);
    if (!layout) return null;
    const {shapes} = layout;
    const isFilled = (s: BuiltShape) => (s.kind === 'arc' || s.kind === 'polygon') && s.fill;

    return <View style={styles.container}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${SIZE} ${SIZE}`} preserveAspectRatio="xMidYMid meet">
            {/* Background fills first; circles/lines/labels stay visible. */}
            {shapes.filter(isFilled).map((s,i)=>renderShape(s,`fill-${i}`))}
            {layout.circles.map(c=><Circle key={`circle-${c.id}`} cx={mapX(c.x)} cy={mapY(c.y)}
                r={mapR(c.r)} stroke={COLOR} strokeWidth={STROKE} fill="none" />)}
            {shapes.filter(s=>!isFilled(s) && s.kind !== 'angleMark').map((s,i)=>renderShape(s,`shape-${i}`))}
            {shapes.filter(s=>s.kind === 'angleMark').map((s,i)=>renderShape(s,`angle-${i}`))}
            {layout.points.map(p=>{
                const at = labels.get(p.id);
                return <React.Fragment key={`point-${p.id}`}>
                    <Circle cx={mapX(p.x)} cy={mapY(p.y)} r={2.5} fill={COLOR} />
                    {p.label && at ? <SvgText x={clamp(mapX(at.x), 8, SIZE - 8)}
                        y={clamp(mapY(at.y) + 5, 14, SIZE - 4)}
                        fontSize={14} fill={COLOR} textAnchor="middle">{p.label}</SvgText> : null}
                </React.Fragment>;
            })}
        </Svg>
    </View>;
}

const styles = StyleSheet.create({
    container: {width:'100%', maxWidth:360, aspectRatio:1, alignSelf:'center'},
});
