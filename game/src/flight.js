// Flight model: weak engine, energy bleed, and the vortex orbit that replaces climbing.
// Inside a devil the tangential wind captures the heading, lift rises with orbit
// tightness, and G accumulates — sampling is a timed risk, not a fly-through.

import { WORLD, DEVILS } from './config.js';

export function newFlight() {
  return {
    x: WORLD.start.x, z: WORLD.start.z, alt: WORLD.start.alt,
    heading: WORLD.start.heading, speed: WORLD.start.speed,
    bank: 0, pitch: 0, throttle: 0.55, vy: 0,
    g: 1, shake: 0, inDevil: null, orbitQuality: 0,
    sampled: new Set(), sampleProgress: 0, samplingId: null,
    hull: 100, time: 0, message: '', messageT: 0,
    state: 'title', // title | flying | landed | crashed | timeout
    score: 0, landingGrade: '',
  };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function nearestDevil(f) {
  let best = null, bestD = 1e9;
  for (const d of DEVILS) {
    const dist = Math.hypot(f.x - d.x, f.z - d.z);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return { devil: best, dist: bestD };
}

export function stepFlight(f, input, dt) {
  if (f.state !== 'flying') return;
  f.time += dt;
  if (f.messageT > 0) f.messageT -= dt;

  // --- controls: bank turns, pitch trades speed for height, throttle is weak ---
  const targetBank = input.bank * 0.95;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.2);
  f.pitch += (input.pitch * 0.42 - f.pitch) * Math.min(1, dt * 2.6);
  f.throttle = Math.max(0, Math.min(1, f.throttle + input.throttle * dt * 0.7));

  const turnRate = Math.tan(f.bank) * 9.81 / Math.max(18, f.speed);
  f.heading = wrap(f.heading + turnRate * dt);

  // Engine thrust barely beats drag at cruise; climbing bleeds speed fast.
  const thrust = f.throttle * 8.6;
  const drag = 0.0034 * f.speed * f.speed + Math.abs(f.bank) * 1.6;
  f.speed += (thrust - drag - Math.sin(f.pitch) * 9.81) * dt;
  f.speed = Math.max(14, Math.min(78, f.speed));

  let lift = Math.sin(f.pitch) * f.speed * 0.55;
  if (f.speed < 24) lift -= (24 - f.speed) * 0.55;          // stall sink
  lift -= 2.1;                                              // weak-engine settle

  // --- vortex capture: tangential wind bends heading around the core ---
  f.inDevil = null; f.orbitQuality = 0;
  let gTarget = 1 + Math.abs(Math.tan(f.bank)) * 0.55;
  for (const d of DEVILS) {
    const dx = f.x - d.x, dz = f.z - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist > d.radius * 2.1 || f.alt > d.height) continue;
    const radial = Math.atan2(dx, dz);                 // bearing from core to plane
    const tangent = radial + Math.PI / 2;              // counter-clockwise wall flow
    const align = Math.cos(wrap(f.heading - tangent)); // 1 = riding the wall
    const band = 1 - Math.min(1, Math.abs(dist - d.radius) / (d.radius * 0.85));
    const capture = Math.max(0, align) * band * d.strength;
    if (capture > 0.12) {
      f.inDevil = d;
      f.orbitQuality = capture;
      // The wall steers you: heading is pulled toward the tangent.
      f.heading = wrap(f.heading + wrap(tangent - f.heading) * Math.min(1, capture * dt * 1.7));
      lift += capture * 26;                            // the devil does the climbing
      f.speed += capture * dt * 6;
      gTarget = 1 + capture * 2.85;
      // Sampling: hold the key while in the glowing band, mid-column.
      const inBand = band > 0.45 && f.alt > 90 && f.alt < d.height - 60;
      if (input.sample && inBand && !f.sampled.has(d.id)) {
        if (f.samplingId !== d.id) { f.samplingId = d.id; f.sampleProgress = 0; }
        f.sampleProgress += dt / WORLD.sampleSeconds;
        if (f.sampleProgress >= 1) {
          f.sampled.add(d.id); f.sampleProgress = 0; f.samplingId = null;
          f.score += 1000;
          f.message = d.name + ' LOGGED — ' + f.sampled.size + '/5. Bank out!';
          f.messageT = 3.2;
        }
      } else if (f.samplingId === d.id && !input.sample) {
        f.sampleProgress = Math.max(0, f.sampleProgress - dt * 0.25);
      }
    }
  }
  if (!f.inDevil) { f.samplingId = null; f.sampleProgress = Math.max(0, f.sampleProgress - dt * 0.4); }

  // --- G load: the price of staying in the wall ---
  f.g += (gTarget - f.g) * Math.min(1, dt * 2.2);
  f.shake = Math.max(0, (f.g - 2.6) / 2.2);
  if (f.g > WORLD.gLimit) {
    f.hull -= dt * 15;
    f.message = 'G OVERLOAD — BANK OUT OF THE WALL';
    f.messageT = 0.4;
    if (f.hull <= 0) { f.state = 'crashed'; f.message = 'The wall tore her apart.'; return; }
  }

  f.vy = lift;
  f.alt += lift * dt;
  f.x += Math.sin(f.heading) * f.speed * dt;
  f.z += Math.cos(f.heading) * f.speed * dt;
  if (f.alt > WORLD.ceiling) { f.alt = WORLD.ceiling; f.vy = Math.min(f.vy, 0); }

  // --- ground contact: runway landing or desert arrival ---
  if (f.alt <= 2) {
    f.alt = 2;
    const r = WORLD.runway;
    const onStrip = Math.abs(f.x - r.x) < r.width && Math.abs(f.z - r.z) < r.length / 2;
    const aligned = Math.abs(wrap(f.heading - r.heading)) < 0.35 ||
                    Math.abs(wrap(f.heading - r.heading - Math.PI)) < 0.35;
    if (onStrip && aligned && f.speed < 52 && f.vy > -11) {
      f.state = 'landed';
      const all = f.sampled.size === DEVILS.length;
      f.landingGrade = f.speed < 32 && f.vy > -4 ? 'GREASED IT' : 'FIRM, BUT HOME';
      f.score += (all ? 2500 : f.sampled.size * 200) + Math.max(0, Math.round(f.hull)) * 5;
      f.message = all ? 'Survey complete. The flat keeps its secrets no longer.'
                      : 'Down safe with ' + f.sampled.size + '/5 devils logged.';
    } else if (f.speed < 34 && f.vy > -8 && !onStrip) {
      f.state = 'landed'; f.landingGrade = 'OFF-STRIP ARRIVAL';
      f.score += f.sampled.size * 150;
      f.message = 'Belly in the salt. The data survives; the paint does not.';
    } else {
      f.state = 'crashed';
      f.message = onStrip ? 'Too hot for the strip.' : 'The flat is unforgiving at speed.';
    }
    return;
  }

  if (f.time > WORLD.timeLimit) { f.state = 'timeout'; f.message = 'Dusk. The devils die with the heat.'; }
  // Soft boundary: mesas turn you back with a warning, not a wall.
  const fromHome = Math.hypot(f.x, f.z - 800);
  if (fromHome > WORLD.flatRadius) {
    f.heading = wrap(f.heading + wrap(Math.atan2(-f.x, 800 - f.z) - f.heading) * dt * 0.5);
    f.message = 'MESA RING — TURN BACK TO THE FLAT'; f.messageT = 0.4;
  }
}
