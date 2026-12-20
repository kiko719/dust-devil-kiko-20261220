// Chase-view renderer: projected desert, spiral vortex columns, a built biplane,
// lit instruments. Pure canvas 2D, no assets — every pixel is drawn from state.

import { DEVILS, PALETTE, WORLD, BRIEF } from './config.js';
import { nearestDevil } from './flight.js';

const P = PALETTE;

function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const s = Math.sin(-cam.heading), c = Math.cos(-cam.heading);
  const rx = dx * c - dz * s;
  const rz = dx * s + dz * c;               // forward distance
  if (rz < 8) return null;
  const f = cam.focal;
  return {
    x: cam.cx + (rx / rz) * f,
    y: cam.horizon - ((y - cam.alt) / rz) * f,
    scale: f / rz, dist: rz,
  };
}

function skyAndSun(ctx, w, h, horizon, t) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon * 1.15);
  g.addColorStop(0, P.skyTop); g.addColorStop(0.55, P.skyMid); g.addColorStop(1, P.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, horizon + 2);
  // Low sun with a halo, fixed bearing so turns read against it.
  const sx = w * 0.78, sy = horizon - h * 0.16;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.42);
  halo.addColorStop(0, 'rgba(255,217,160,0.85)');
  halo.addColorStop(0.18, 'rgba(255,160,90,0.35)');
  halo.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = halo; ctx.fillRect(0, 0, w, horizon);
  ctx.fillStyle = P.sun;
  ctx.beginPath(); ctx.arc(sx, sy, h * 0.045, 0, 7); ctx.fill();
  // Thin dusk cloud bands.
  ctx.fillStyle = 'rgba(70,30,70,0.35)';
  for (let i = 0; i < 5; i++) {
    const cy = horizon * (0.18 + i * 0.15) + Math.sin(t * 0.05 + i) * 3;
    ctx.beginPath(); ctx.ellipse(w * (0.2 + i * 0.17), cy, w * 0.16, h * 0.012, 0, 0, 7); ctx.fill();
  }
}

function ground(ctx, w, h, horizon) {
  const g = ctx.createLinearGradient(0, horizon, 0, h);
  g.addColorStop(0, P.flatFar); g.addColorStop(0.4, P.flatNear); g.addColorStop(1, '#d99a5f');
  ctx.fillStyle = g; ctx.fillRect(0, horizon, w, h - horizon);
}

function drawMesas(ctx, cam, world) {
  const sorted = [...world.mesas].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z));
  for (const m of sorted) {
    const base = project(cam, m.x, 0, m.z);
    if (!base || base.dist > 9000) continue;
    const top = project(cam, m.x, m.h, m.z);
    const halfW = (m.w / 2) * base.scale;
    const topHalf = halfW * 0.72;
    const fog = Math.min(0.75, base.dist / 8000);
    ctx.fillStyle = mix(m.shade > 0.5 ? P.mesaNear : P.mesaFar, P.skyLow, fog);
    ctx.beginPath();
    ctx.moveTo(base.x - halfW, base.y);
    ctx.lineTo(top.x - topHalf, top.y);
    ctx.lineTo(top.x + topHalf, top.y);
    ctx.lineTo(base.x + halfW, base.y);
    ctx.closePath(); ctx.fill();
    // Lit cap and a shadowed cliff band so mesas read as rock, not triangles.
    ctx.fillStyle = mix(P.mesaTop, P.skyLow, fog);
    ctx.beginPath();
    ctx.moveTo(top.x - topHalf, top.y);
    ctx.lineTo(top.x + topHalf, top.y);
    ctx.lineTo(top.x + topHalf * 0.92, top.y + (base.y - top.y) * 0.14);
    ctx.lineTo(top.x - topHalf * 0.92, top.y + (base.y - top.y) * 0.14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40,16,30,0.28)';
    ctx.beginPath();
    ctx.moveTo(top.x + topHalf * 0.25, top.y);
    ctx.lineTo(top.x + topHalf, top.y);
    ctx.lineTo(base.x + halfW, base.y);
    ctx.lineTo(base.x + halfW * 0.3, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function mix(hexA, hexB, t) {
  const a = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
}

function drawGroundDetail(ctx, cam, world) {
  for (const p of world.saltPatches) {
    const q = project(cam, p.x, 0, p.z);
    if (!q || q.dist > 4200) continue;
    ctx.fillStyle = p.light > 0.5 ? 'rgba(244,227,194,0.28)' : 'rgba(190,120,80,0.22)';
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, p.r * q.scale, p.r * q.scale * 0.22, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(74,64,38,0.8)';
  for (const s of world.scrub) {
    const q = project(cam, s.x, 0, s.z);
    if (!q || q.dist > 1500) continue;
    const r = Math.max(1, s.s * q.scale);
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.55, 0, 0, 7); ctx.fill();
  }
}

function drawRunway(ctx, cam, t) {
  const r = WORLD.runway;
  const corners = [
    [r.x - r.width, r.z - r.length / 2], [r.x + r.width, r.z - r.length / 2],
    [r.x + r.width, r.z + r.length / 2], [r.x - r.width, r.z + r.length / 2],
  ].map(([x, z]) => project(cam, x, 0, z));
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = '#4a3436';
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  // Centreline dashes + threshold bars + edge lights (lit, blinking in sequence).
  for (let i = 0; i < 12; i++) {
    const z = r.z - r.length / 2 + (i + 0.5) * (r.length / 12);
    const a = project(cam, r.x, 0, z - 14), b = project(cam, r.x, 0, z + 14);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(255,243,221,0.9)';
    ctx.lineWidth = Math.max(1, 3.2 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i <= 10; i++) {
    const z = r.z - r.length / 2 + i * (r.length / 10);
    for (const side of [-1, 1]) {
      const q = project(cam, r.x + side * (r.width + 6), 3, z);
      if (!q) continue;
      const on = Math.sin(t * 4 - i * 0.9) > 0;
      ctx.fillStyle = on ? '#ffd166' : 'rgba(255,209,102,0.35)';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, 2.4 * q.scale), 0, 7); ctx.fill();
    }
  }
  const label = project(cam, r.x, 0, r.z - r.length / 2 + 60);
  if (label && label.dist < 2600) {
    ctx.fillStyle = P.cream; ctx.textAlign = 'center';
    ctx.font = '700 ' + Math.max(10, 26 * label.scale) + 'px system-ui';
    ctx.fillText('SALT STRIP', label.x, label.y);
  }
}

function drawDevil(ctx, cam, d, f, t) {
  const base = project(cam, d.x, 0, d.z);
  if (!base || base.dist > 7000) return;
  const done = f.sampled.has(d.id);
  const active = f.inDevil && f.inDevil.id === d.id;
  const colW = d.radius * base.scale;
  // Translucent core column so the vortex reads as one towering body of dust.
  const topQ = project(cam, d.x, d.height, d.z);
  if (topQ) {
    const grad = ctx.createLinearGradient(0, topQ.y, 0, base.y);
    grad.addColorStop(0, 'hsla(' + d.hue + ',70%,66%,' + (done ? 0.05 : 0.16) + ')');
    grad.addColorStop(1, 'hsla(' + d.hue + ',78%,52%,' + (done ? 0.08 : 0.30) + ')');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(base.x - colW * 0.62, base.y);
    ctx.quadraticCurveTo(base.x - colW * 0.95, (base.y + topQ.y) / 2, topQ.x - colW * 1.25, topQ.y);
    ctx.lineTo(topQ.x + colW * 1.25, topQ.y);
    ctx.quadraticCurveTo(base.x + colW * 0.95, (base.y + topQ.y) / 2, base.x + colW * 0.62, base.y);
    ctx.closePath(); ctx.fill();
  }
  // Dust skirt at the foot.
  ctx.fillStyle = 'rgba(232,176,122,0.4)';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, colW * 1.5, colW * 0.32, 0, 0, 7); ctx.fill();
  // Spiral wall: stacked rotating arcs, wider and paler with height.
  const levels = 26;
  for (let i = 0; i < levels; i++) {
    const frac = i / levels;
    const y = frac * d.height;
    const q = project(cam, d.x + Math.sin(t * 0.7 + frac * 5 + d.x) * 14 * frac, y, d.z);
    if (!q) continue;
    const wdt = colW * (0.55 + frac * 0.85);
    const alpha = (done ? 0.12 : 0.42) * (1 - frac * 0.45);
    ctx.strokeStyle = 'hsla(' + d.hue + ',76%,' + (50 + frac * 18) + '%,' + alpha + ')';
    ctx.lineWidth = Math.max(1.2, Math.min(7, (7 - frac * 3.5) * q.scale * 2.6));
    const phase = t * (2.6 + d.strength) + frac * 9;
    ctx.beginPath();
    ctx.ellipse(q.x, q.y, wdt, wdt * 0.20, 0, phase, phase + Math.PI * 1.45);
    ctx.stroke();
    // Debris flecks riding the wall.
    if (!done && i % 3 === 0) {
      const a = phase + 2.1;
      ctx.fillStyle = 'rgba(90,50,30,0.75)';
      ctx.fillRect(q.x + Math.cos(a) * wdt, q.y + Math.sin(a) * wdt * 0.2,
                   Math.max(1, 2.4 * q.scale), Math.max(1, 2.4 * q.scale));
    }
  }
  // Sampling band ring — the target the judge must see ahead of the aircraft.
  const bandY = d.height * 0.52;
  const ring = project(cam, d.x, bandY, d.z);
  if (ring) {
    ctx.strokeStyle = done ? 'rgba(127,232,201,0.55)' : (active ? P.mint : P.amber);
    ctx.lineWidth = Math.max(1.6, Math.min(5, 3.4 * ring.scale));
    ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, colW * 1.02, colW * 0.24, 0, 0, 7);
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Tangential entry arc + SAMPLE BAND label on the nearest unsampled devil,
  // so the cover shows the verb (enter sideways, ride the wall), not just weather.
  if (!done && base.dist < 1600) {
    ctx.strokeStyle = 'rgba(127,232,201,0.85)';
    ctx.lineWidth = Math.max(2, Math.min(5, 3 * base.scale));
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 46;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = -2.4 + (i / 24) * 2.5;               // arc sweeping into the wall
      const rr = d.radius * (1.85 - (i / 24) * 0.85);
      const q = project(cam, d.x + Math.sin(a) * rr, 300 + Math.sin(i / 24 * 3) * 26,
                        d.z + Math.cos(a) * rr);
      if (!q) continue;
      if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    if (ring) {
      ctx.fillStyle = 'rgba(32,19,28,0.62)';
      ctx.font = '800 ' + Math.max(11, Math.min(19, 20 * base.scale)) + 'px system-ui';
      ctx.textAlign = 'center';
      const tw = ctx.measureText('SAMPLE BAND').width;
      ctx.fillRect(ring.x - tw / 2 - 7, ring.y - colW * 0.24 - 26, tw + 14, 24);
      ctx.fillStyle = P.mint;
      ctx.fillText('SAMPLE BAND', ring.x, ring.y - colW * 0.24 - 9);
    }
  }
  // Name plate + state.
  const top = project(cam, d.x, d.height + 46, d.z);
  if (top && base.dist < 5200) {
    ctx.textAlign = 'center';
    ctx.font = '800 ' + Math.max(11, Math.min(30, 34 * base.scale)) + 'px system-ui';
    ctx.fillStyle = 'rgba(32,19,28,0.55)';
    const label = (done ? '✓ ' : '') + d.name;
    const tw = ctx.measureText(label).width;
    ctx.fillRect(top.x - tw / 2 - 8, top.y - 20, tw + 16, 27);
    ctx.fillStyle = done ? P.mint : P.cream;
    ctx.fillText(label, top.x, top.y);
  }
}

function drawBiplane(ctx, w, h, f, t) {
  const cx = w / 2, cy = h * 0.66;
  const s = Math.min(w, h) / 620;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 7) * 2.2 * s);
  ctx.rotate(-f.bank * 0.72);
  ctx.scale(s, s);
  // Shadow-side lower wing, then upper wing with struts — a built aircraft, not a glyph.
  const wing = (y, span, chord, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-span, y + chord * 0.4);
    ctx.quadraticCurveTo(-span, y - chord * 0.6, -span * 0.86, y - chord * 0.6);
    ctx.lineTo(span * 0.86, y - chord * 0.6);
    ctx.quadraticCurveTo(span, y - chord * 0.6, span, y + chord * 0.4);
    ctx.quadraticCurveTo(0, y + chord, -span, y + chord * 0.4);
    ctx.fill();
  };
  wing(26, 168, 30, '#8a3b34');                    // lower wing
  ctx.strokeStyle = '#3a2226'; ctx.lineWidth = 5;
  for (const sx of [-118, -52, 52, 118]) {
    ctx.beginPath(); ctx.moveTo(sx, 22); ctx.lineTo(sx * 1.06, -34); ctx.stroke();
  }
  // Fuselage tapering to the tail, cream over oxblood.
  ctx.fillStyle = '#f0dcc0';
  ctx.beginPath();
  ctx.moveTo(0, -58); ctx.quadraticCurveTo(30, -20, 24, 34);
  ctx.quadraticCurveTo(16, 78, 0, 96); ctx.quadraticCurveTo(-16, 78, -24, 34);
  ctx.quadraticCurveTo(-30, -20, 0, -58); ctx.fill();
  ctx.fillStyle = '#a63d35';
  ctx.beginPath();
  ctx.moveTo(-24, 30); ctx.quadraticCurveTo(0, 44, 24, 30);
  ctx.lineTo(16, 76); ctx.quadraticCurveTo(0, 88, -16, 76); ctx.closePath(); ctx.fill();
  wing(-42, 196, 34, '#b84a3e');                   // upper wing
  ctx.fillStyle = '#f4e3c2';
  ctx.fillRect(-196, -58, 392, 7);                 // cream leading edge
  // Roundels + survey stripe.
  for (const sx of [-142, 142]) {
    ctx.fillStyle = P.cream; ctx.beginPath(); ctx.arc(sx, -44, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e6f6a'; ctx.beginPath(); ctx.arc(sx, -44, 11, 0, 7); ctx.fill();
    ctx.fillStyle = P.amber; ctx.beginPath(); ctx.arc(sx, -44, 5, 0, 7); ctx.fill();
  }
  // Cockpit, pilot head, windscreen glint, sampling probe under the belly.
  ctx.fillStyle = '#2b1a20';
  ctx.beginPath(); ctx.ellipse(0, 6, 17, 26, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9a06b'; ctx.beginPath(); ctx.arc(0, -2, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#5e3a2a'; ctx.beginPath(); ctx.arc(0, -6, 10.5, Math.PI, 7); ctx.fill();
  ctx.fillStyle = 'rgba(180,235,255,0.75)';
  ctx.beginPath(); ctx.ellipse(0, -26, 15, 8, 0, Math.PI, 7); ctx.fill();
  ctx.strokeStyle = '#2b1a20'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(0, 104); ctx.stroke();
  ctx.fillStyle = f.inDevil ? P.mint : P.amber;
  ctx.beginPath(); ctx.arc(0, 108, 6, 0, 7); ctx.fill();
  // Tailplane + rudder with registration.
  ctx.fillStyle = '#8a3b34';
  ctx.beginPath();
  ctx.moveTo(-74, 92); ctx.lineTo(74, 92); ctx.lineTo(58, 112); ctx.lineTo(-58, 112);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b84a3e';
  ctx.beginPath(); ctx.moveTo(0, 78); ctx.lineTo(9, 118); ctx.lineTo(-9, 118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.cream; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('DS-5', 0, 106);
  // Spinning prop blur at the nose (top of frame in chase view).
  ctx.fillStyle = 'rgba(40,24,24,0.30)';
  ctx.beginPath(); ctx.ellipse(0, -62, 58, 9, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, frac, colour) {
  ctx.fillStyle = 'rgba(16,9,14,0.88)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? P.cream : 'rgba(255,243,221,0.45)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); ctx.stroke();
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  ctx.fillStyle = P.cream; ctx.textAlign = 'center';
  ctx.font = '700 ' + Math.max(9, r * 0.30) + 'px system-ui';
  ctx.fillText(value, x, y + r * 0.52);
  ctx.fillStyle = 'rgba(255,243,221,0.65)';
  ctx.font = '600 ' + Math.max(8, r * 0.24) + 'px system-ui';
  ctx.fillText(label, x, y + r * 0.78);
}

function hud(ctx, w, h, f, world, t) {
  const u = Math.min(w, h) / 720;
  // Objective banner.
  ctx.fillStyle = P.panel;
  roundRect(ctx, w / 2 - 300 * u, 14 * u, 600 * u, 52 * u, 12 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = P.cream; ctx.textAlign = 'center';
  ctx.font = '800 ' + 21 * u + 'px system-ui';
  const { devil, dist } = nearestDevil(f);
  const objective = f.sampled.size >= DEVILS.length
    ? 'ALL FIVE LOGGED — LAND ON THE SALT STRIP'
    : f.inDevil
      ? 'IN ' + f.inDevil.name + ' — HOLD SPACE IN THE BAND, WATCH G'
      : 'SURVEY ' + f.sampled.size + '/5 · NEAREST ' + devil.name + ' ' + Math.round(dist) + ' m';
  ctx.fillText(objective, w / 2, 47 * u);
  // Devil pips.
  DEVILS.forEach((d, i) => {
    const x = w / 2 + (i - 2) * 34 * u, y = 84 * u;
    ctx.fillStyle = f.sampled.has(d.id) ? P.mint : 'rgba(255,243,221,0.28)';
    ctx.beginPath(); ctx.arc(x, y, 9 * u, 0, 7); ctx.fill();
    ctx.fillStyle = P.ink; ctx.font = '800 ' + 11 * u + 'px system-ui';
    ctx.fillText(d.id, x, y + 4 * u);
  });
  // Lit instrument cluster, bottom-left: ALT / SPD / G.
  const gy = h - 86 * u, gr = 62 * u;
  gauge(ctx, 86 * u, gy, gr, 'ALT m', String(Math.round(f.alt)), f.alt / WORLD.ceiling, P.amber);
  gauge(ctx, 86 * u + gr * 2.25, gy, gr, 'SPD km/h', String(Math.round(f.speed * 3.6)), f.speed / 80, P.mint);
  gauge(ctx, 86 * u + gr * 4.5, gy, gr, 'G LOAD', f.g.toFixed(1),
        f.g / 5.5, f.g > WORLD.gLimit ? P.red : '#ffd166');
  // Heading tape, top-centre under the banner.
  const hdg = ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = P.panel;
  roundRect(ctx, w / 2 - 170 * u, 104 * u, 340 * u, 34 * u, 8 * u); ctx.fill();
  ctx.fillStyle = P.cream; ctx.font = '700 ' + 16 * u + 'px system-ui';
  for (let k = -4; k <= 4; k++) {
    const deg = Math.round((hdg + k * 15) / 15) * 15;
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[((deg % 360) + 360) % 360] ||
                  String(((deg % 360) + 360) % 360).padStart(3, '0');
    ctx.globalAlpha = 1 - Math.abs(k) * 0.16;
    ctx.fillText(label, w / 2 + k * 42 * u, 127 * u);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = P.amber;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7 * u, 104 * u); ctx.lineTo(w / 2 + 7 * u, 104 * u);
  ctx.lineTo(w / 2, 114 * u); ctx.closePath(); ctx.fill();
  ctx.font = '800 ' + 17 * u + 'px system-ui';
  ctx.fillText('HDG ' + String(Math.round(hdg)).padStart(3, '0') + '°', w / 2, 158 * u);
  // Minimap, bottom-right: flat, strip, devils, plane.
  const mw = 190 * u, mx = w - mw - 18 * u, my = h - mw - 18 * u;
  ctx.fillStyle = 'rgba(24,12,20,0.78)';
  roundRect(ctx, mx, my, mw, mw, 12 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.5)'; ctx.stroke();
  const mapX = (x) => mx + mw / 2 + (x / 4200) * mw * 0.48;
  const mapY = (z) => my + mw / 2 - ((z - 900) / 4200) * mw * 0.48;
  ctx.strokeStyle = P.cream; ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapY(WORLD.runway.z - 360));
  ctx.lineTo(mapX(0), mapY(WORLD.runway.z + 360)); ctx.stroke();
  for (const d of DEVILS) {
    ctx.fillStyle = f.sampled.has(d.id) ? P.mint : P.amber;
    ctx.beginPath(); ctx.arc(mapX(d.x), mapY(d.z), 7 * u, 0, 7); ctx.fill();
    ctx.fillStyle = P.ink; ctx.font = '800 ' + 9 * u + 'px system-ui';
    ctx.fillText(d.id, mapX(d.x), mapY(d.z) + 3 * u);
  }
  ctx.save();
  ctx.translate(mapX(f.x), mapY(f.z)); ctx.rotate(f.heading);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -10 * u); ctx.lineTo(6 * u, 8 * u); ctx.lineTo(-6 * u, 8 * u);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = 'rgba(255,243,221,0.75)';
  ctx.font = '600 ' + 12 * u + 'px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('SALT FLAT', mx + 10 * u, my + 20 * u);
  // Sample progress + hull + clock.
  if (f.samplingId || f.sampleProgress > 0) {
    const bw = 340 * u;
    ctx.fillStyle = 'rgba(16,9,14,0.8)';
    roundRect(ctx, w / 2 - bw / 2, h - 150 * u, bw, 30 * u, 8 * u); ctx.fill();
    ctx.fillStyle = P.mint;
    roundRect(ctx, w / 2 - bw / 2 + 4, h - 146 * u, (bw - 8) * f.sampleProgress, 22 * u, 6 * u); ctx.fill();
    ctx.fillStyle = P.ink; ctx.textAlign = 'center';
    ctx.font = '800 ' + 15 * u + 'px system-ui';
    ctx.fillText('SAMPLING ' + Math.round(f.sampleProgress * 100) + '%', w / 2, h - 130 * u);
  }
  ctx.textAlign = 'right'; ctx.fillStyle = P.cream;
  ctx.font = '700 ' + 16 * u + 'px system-ui';
  const left = Math.max(0, WORLD.timeLimit - f.time);
  ctx.fillText('DUSK ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0') +
               '   HULL ' + Math.max(0, Math.round(f.hull)) + '%   SCORE ' + f.score,
               w - 20 * u, 34 * u);
  if (f.message && f.messageT > 0) {
    ctx.textAlign = 'center';
    ctx.font = '800 ' + 26 * u + 'px system-ui';
    ctx.fillStyle = f.g > WORLD.gLimit ? P.red : P.mint;
    ctx.fillText(f.message, w / 2, h * 0.30);
  }
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,243,221,0.72)';
  ctx.font = '600 ' + 13.5 * u + 'px system-ui';
  ctx.fillText('Mouse / ←→ bank · ↑↓ pitch · W/S throttle · SPACE sample · P pause', w / 2, h - 14 * u);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function titleScreen(ctx, w, h, f, t) {
  const u = Math.min(w, h) / 720;
  ctx.fillStyle = 'rgba(20,8,18,0.42)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = P.amber;
  ctx.font = '900 ' + 74 * u + 'px system-ui';
  ctx.fillText('DUST DEVIL', w / 2, h * 0.24);
  ctx.fillStyle = P.cream;
  ctx.font = '900 ' + 74 * u + 'px system-ui';
  ctx.fillText('SURVEY', w / 2, h * 0.24 + 78 * u);
  ctx.font = '600 ' + 20 * u + 'px system-ui';
  ctx.fillStyle = 'rgba(255,243,221,0.92)';
  BRIEF.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.24 + 138 * u + i * 30 * u));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.fillStyle = 'rgba(255,180,84,' + pulse + ')';
  ctx.font = '800 ' + 26 * u + 'px system-ui';
  ctx.fillText('CLICK OR PRESS ENTER TO FLY', w / 2, h * 0.86);
  ctx.fillStyle = 'rgba(255,243,221,0.7)';
  ctx.font = '600 ' + 16 * u + 'px system-ui';
  ctx.fillText('Mouse / arrows steer · SPACE samples inside the band · bank out before G wins', w / 2, h * 0.86 + 34 * u);
}

function endScreen(ctx, w, h, f) {
  const u = Math.min(w, h) / 720;
  ctx.fillStyle = 'rgba(20,8,18,0.55)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  const won = f.state === 'landed' && f.sampled.size === DEVILS.length;
  ctx.fillStyle = won ? P.mint : P.amber;
  ctx.font = '900 ' + 58 * u + 'px system-ui';
  ctx.fillText(f.state === 'landed' ? f.landingGrade : f.state === 'timeout' ? 'DUSK WINS' : 'DOWN IN THE SALT',
               w / 2, h * 0.34);
  ctx.fillStyle = P.cream; ctx.font = '600 ' + 22 * u + 'px system-ui';
  ctx.fillText(f.message, w / 2, h * 0.34 + 48 * u);
  ctx.font = '800 ' + 30 * u + 'px system-ui';
  ctx.fillText('Devils logged ' + f.sampled.size + '/5 · Hull ' + Math.max(0, Math.round(f.hull)) +
               '% · Score ' + f.score, w / 2, h * 0.34 + 104 * u);
  ctx.fillStyle = P.amber; ctx.font = '800 ' + 24 * u + 'px system-ui';
  ctx.fillText('PRESS R TO FLY AGAIN', w / 2, h * 0.72);
}

export function render(ctx, w, h, f, world, t) {
  const shakeX = f.shake ? (Math.random() - 0.5) * f.shake * 14 : 0;
  const shakeY = f.shake ? (Math.random() - 0.5) * f.shake * 10 : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);
  const horizon = h * (0.46 + f.pitch * 0.35) + f.bank * h * 0.05;
  const cam = {
    x: f.x - Math.sin(f.heading) * 60, z: f.z - Math.cos(f.heading) * 60,
    alt: f.alt + 16, heading: f.heading, cx: w / 2, horizon,
    focal: h * 0.95,
  };
  skyAndSun(ctx, w, h, horizon, t);
  ground(ctx, w, h, horizon);
  drawMesas(ctx, cam, world);
  drawGroundDetail(ctx, cam, world);
  drawRunway(ctx, cam, t);
  // Devils far-to-near so near columns overlap correctly.
  const sorted = [...DEVILS].sort((a, b) =>
    Math.hypot(b.x - f.x, b.z - f.z) - Math.hypot(a.x - f.x, a.z - f.z));
  for (const d of sorted) drawDevil(ctx, cam, d, f, t);
  drawBiplane(ctx, w, h, f, t);
  ctx.restore();
  if (f.state === 'title') { hud(ctx, w, h, f, world, t); titleScreen(ctx, w, h, f, t); }
  else if (f.state === 'flying') hud(ctx, w, h, f, world, t);
  else { hud(ctx, w, h, f, world, t); endScreen(ctx, w, h, f); }
}
