import type { ConstructionStep } from './construct';

export interface QuadraticVisualization {
  type: 'quadratic';
  a: number;
  b: number;
  c: number;
  vertexX: number;
  vertexY: number;
}

export interface NumberLineVisualization {
  type: 'number_line';
  lower?: number;
  upper?: number;
  lowerClosed: boolean;
  upperClosed: boolean;
}

export type MathVisualization = QuadraticVisualization | NumberLineVisualization | GeometryVisualization;

export interface DiagramPoint {
  id: string;
  x: number;
  y: number;
  label?: string;
}

export interface DiagramAngle {
    vertex: string;
    from: string;
    to: string;
    label?: string;
    value?: number;
}

export interface DiagramParallelRelation {
    first: [string, string];
    second: [string, string];
}

export interface DiagramPerpendicularRelation {
  first: [string, string];
  second: [string, string];
}

export interface DiagramSegment {
  from: string;
  to: string;
}

export interface DiagramLabel {
  x: number;
  y: number;
  text: string;
}


export interface GeometryVisualization {
  type: 'geometry';
  points: DiagramPoint[];
  angles?: DiagramAngle[];
  parallel?: DiagramParallelRelation[];
  perpendicular?: DiagramPerpendicularRelation[];
  segments: DiagramSegment[];
  labels?: DiagramLabel[];
  circles?: { id: string; center: string; through: string }[];
  onCircle?: { point: string; circle: string }[];
  onLine?: { point: string; line: [string, string] }[];
  midpoints?: { point: string; of: [string, string] }[];
  construction?: ConstructionStep[];
}
