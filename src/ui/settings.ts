export interface Settings { sensitivity: number; invert: boolean; leftHanded: boolean; boil: boolean; comfort: boolean; fov: number; music: number; sound: number; vibration: boolean; text: number; guide: boolean }
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DEFAULTS: Settings = { sensitivity: 1, invert: false, leftHanded: false, boil: !calm, comfort: calm, fov: 56, music: 1, sound: 1, vibration: true, text: 1, guide: true };

export const FIELDS: ({ k: keyof Settings; name: string } & ({ kind: 'range'; min: number; max: number; step: number } | { kind: 'check' }))[] = [
  { k: 'sensitivity', name: 'Look speed', kind: 'range', min: 0.3, max: 2.5, step: 0.1 },
  { k: 'fov', name: 'Field of view', kind: 'range', min: 48, max: 78, step: 1 },
  { k: 'sound', name: 'Sound', kind: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'music', name: 'Music', kind: 'range', min: 0, max: 1, step: 0.05 },
  { k: 'text', name: 'Text size', kind: 'range', min: 0.85, max: 1.5, step: 0.05 },
  { k: 'guide', name: 'Show me what to do', kind: 'check' },
  { k: 'invert', name: 'Look upside down', kind: 'check' },
  { k: 'leftHanded', name: 'Left-handed', kind: 'check' },
  { k: 'boil', name: 'Living lines', kind: 'check' },
  { k: 'comfort', name: 'Calm camera', kind: 'check' },
  { k: 'vibration', name: 'Vibration', kind: 'check' },
];
