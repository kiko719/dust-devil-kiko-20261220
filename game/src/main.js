// Dust Devil Survey — game loop, states, and deterministic screenshot poses.
// ?shot=play|title|win|loss poses a real mid-flight state for the cover shots;
// normal play starts on the title and flies the full survey.

import { buildWorld } from './world.js';
import { newFlight, stepFlight } from './flight.js';
import { render } from './render.js';
import { makeInput } from './input.js';
import { DEVILS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = buildWorld();
let flight = newFlight();
let paused = false;

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize); resize();

function start() {
  flight = newFlight();
  flight.state = 'flying';
  paused = false;
  status.textContent = 'Flying. Survey five dust devils, then land on the salt strip.';
}

const input = makeInput(canvas, (code) => {
  if ((code === 'Enter' || code === 'Pointer') && flight.state === 'title') start();
  else if (code === 'KeyR' && flight.state !== 'flying') start();
  else if (code === 'KeyP' && flight.state === 'flying') paused = !paused;
});

// Screenshot poses: real states reached through the same flight model fields,
// frozen at the most readable instant (in the wall, band ahead, HUD lit).
function pose(name) {
  flight = newFlight();
  if (name === 'title') { flight.state = 'title'; return; }
  flight.state = 'flying';
  const amber = DEVILS[0];
  // Tangential approach: AMBER's column fills the frame ahead, wall entry imminent,
  // BRINE's column visible beyond it — the survey course reads at a glance.
  flight.x = amber.x + 95;
  flight.z = amber.z - 640;
  flight.alt = 310; flight.speed = 47; flight.bank = -0.30;
  flight.heading = -0.14; // aimed at the wall's tangent, not the core
  flight.g = 1.8; flight.throttle = 0.7; flight.time = 74;
  flight.sampled = new Set(['C']);
  flight.score = 1000;
  flight.message = 'ENTER SIDEWAYS — RIDE THE WALL'; flight.messageT = 2;
  if (name === 'win') {
    flight.state = 'landed';
    flight.sampled = new Set(DEVILS.map((d) => d.id));
    flight.landingGrade = 'GREASED IT';
    flight.score = 7950; flight.hull = 88;
    flight.message = 'Survey complete. The flat keeps its secrets no longer.';
    flight.x = 0; flight.z = -820; flight.alt = 60; flight.heading = 0; flight.bank = 0;
    flight.inDevil = null; flight.samplingId = null; flight.sampleProgress = 0; flight.g = 1;
  }
  if (name === 'loss') {
    flight.state = 'crashed';
    flight.sampled = new Set(['A', 'B']);
    flight.score = 2000; flight.hull = 0;
    flight.message = 'The wall tore her apart.';
    flight.g = 4.9;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) pose(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused && !shot) {
    if (flight.state === 'title') {
      // Idle drift behind the title so the cover shows a living desert.
      flight.heading += dt * 0.03;
      flight.x += Math.sin(flight.heading) * 12 * dt;
      flight.z += Math.cos(flight.heading) * 12 * dt;
    } else {
      stepFlight(flight, input.read(), dt);
    }
  }
  render(ctx, canvas.width, canvas.height, flight, world, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
