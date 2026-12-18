/** A field id from FIELDS in fields.tsx (e.g. "full", "volleyball"); unknown ids render blank. */
export type Background = string;

export type El =
  | { id: string; type: "player"; x: number; y: number; team: "A" | "B"; label?: string }
  | { id: string; type: "cone" | "ball" | "goal"; x: number; y: number }
  | { id: string; type: "arrow"; x: number; y: number; x2: number; y2: number; style: "run" | "pass" | "dribble" }
  | { id: string; type: "line"; x: number; y: number; x2: number; y2: number }
  | { id: string; type: "free"; x: number; y: number; points: [number, number][] }
  | { id: string; type: "text"; x: number; y: number; text: string };

export type Diagram = { background: Background; elements: El[] };

export const W = 1000;
export const H = 640;
