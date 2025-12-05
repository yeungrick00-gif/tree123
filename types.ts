export enum ShapeType {
  TREE = 'Tree',
  HEART = 'Heart',
  SPHERE = 'Planet',
  FIREWORKS = 'Fireworks',
  BUDDHA = 'Buddha' // Simplified as a meditative cylinder/spiral for this procedural demo
}

export interface HandState {
  isDetected: boolean;
  gesture: 'OPEN' | 'CLOSED' | 'NEUTRAL';
  position: { x: number; y: number; z: number };
  rotation: number; // Normalized x-axis movement
  pinchDistance: number;
}

export interface AppState {
  currentShape: ShapeType;
  primaryColor: string;
  particleCount: number;
  showCamera: boolean;
}