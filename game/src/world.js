// Terrain dressing: mesa ring, salt polygons, scrub and the landing strip.
// Everything is generated from a fixed seed so screenshots are reproducible.

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildWorld() {
  const rand = rng(20261220);
  const mesas = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.18;
    const d = 4300 + rand() * 1600;
    mesas.push({
      x: Math.sin(a) * d, z: Math.cos(a) * d,
      w: 700 + rand() * 1100, h: 260 + rand() * 420, depth: 500 + rand() * 600,
      shade: rand(),
    });
  }
  // A few nearer buttes to give parallax against the flat.
  for (const [x, z, w, h] of [[-2100, 600, 620, 300], [2300, 1400, 760, 360],
                              [-1900, 2600, 540, 240], [2100, 3200, 680, 320],
                              [1500, -500, 480, 200], [-1600, -700, 520, 220]]) {
    mesas.push({ x, z, w, h, depth: 420, shade: rand() });
  }
  const saltPatches = [];
  for (let i = 0; i < 130; i++) {
    saltPatches.push({
      x: (rand() - 0.5) * 7600, z: (rand() - 0.5) * 7600 + 900,
      r: 90 + rand() * 320, light: rand(),
    });
  }
  const scrub = [];
  for (let i = 0; i < 340; i++) {
    scrub.push({
      x: (rand() - 0.5) * 6800, z: (rand() - 0.5) * 6800 + 800,
      s: 2.5 + rand() * 5, tone: rand(),
    });
  }
  const windsocks = [
    { x: 70, z: -1180 }, { x: -70, z: -620 },
  ];
  return { mesas, saltPatches, scrub, windsocks };
}
