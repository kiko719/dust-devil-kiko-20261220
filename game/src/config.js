// Dust Devil Survey — course data: five named vortexes over one desert salt flat.
// The verb is orbit-and-sample: a weak engine cannot climb, so altitude and data
// both come from riding a dust devil's tangential wall, then ejecting before G builds.

export const WORLD = {
  flatRadius: 5200,          // metres of salt flat before the mesa ring
  runway: { x: 0, z: -900, heading: 0, length: 720, width: 46 },
  start: { x: 0, z: -1500, alt: 260, heading: 0, speed: 42 },
  ceiling: 980,
  sampleSeconds: 4.2,        // seconds in the sampling band to log one devil
  gLimit: 4.6,               // sustained G that shakes the airframe apart
  timeLimit: 420,
};

export const DEVILS = [
  { id: 'A', name: 'AMBER',   x: -420,  z:  260, radius: 120, height: 640, strength: 1.0, hue: 34 },
  { id: 'B', name: 'BRINE',   x:  980,  z:  880, radius: 140, height: 720, strength: 1.15, hue: 28 },
  { id: 'C', name: 'CINDER',  x: -1350, z: 1500, radius: 105, height: 580, strength: 0.9, hue: 18 },
  { id: 'D', name: 'DUNLIN',  x:  520,  z: 2150, radius: 160, height: 800, strength: 1.3, hue: 40 },
  { id: 'E', name: 'EMBER-9', x: -260,  z: 2950, radius: 130, height: 700, strength: 1.2, hue: 12 },
];

export const PALETTE = {
  skyTop: '#2b1a4a', skyMid: '#8a3b5e', skyLow: '#e8804f', sun: '#ffd9a0',
  flatNear: '#e8b07a', flatFar: '#c97e52', salt: '#f4e3c2',
  mesaNear: '#7a3b3a', mesaFar: '#5e2f45', mesaTop: '#a85a44',
  ink: '#20131c', panel: 'rgba(24,12,20,0.78)', amber: '#ffb454',
  mint: '#7fe8c9', red: '#ff5a4e', cream: '#fff3dd',
};

export const BRIEF = [
  'Your engine is too weak to climb. The desert climbs for you.',
  'Enter a dust devil sideways, ride its wall, hold SPACE in the',
  'glowing band to sample it — then bank out before G tears you loose.',
  'Log all five devils and put her down on the salt strip.',
];
