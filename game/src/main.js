// Emberline entry point: input, the fixed-step loop, and the wire
// between the engine's sortie and the renderer's canvas.

import { newSortie, startSortie, stepSortie, dropWater } from "./engine.js";
import { render } from "./render.js";
import { applyShot } from "./shots.js";
import {
  ensureAudio, updateAudio, playDrop, playSplash, playScoop, playVerdict,
} from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get("seed") || "7", 10) || 7;
const shot = params.get("shot");

let sortie = newSortie(seed);
if (shot) applyShot(sortie, shot);

const keys = new Set();
const mouse = { x: 0, y: 0, active: false };
let wasScooping = false;
let verdictPlayed = false;

function reset() {
  sortie = newSortie(seed);
  startSortie(sortie);
  verdictPlayed = false;
  wasScooping = false;
}

function readInput() {
  return {
    throttleUp: keys.has("KeyW"),
    throttleDown: keys.has("KeyS"),
    bank: (keys.has("KeyA") || keys.has("ArrowLeft") ? -1 : 0)
      + (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0),
    pitch: (keys.has("ArrowUp") ? 1 : 0) + (keys.has("ArrowDown") ? -1 : 0),
    boost: keys.has("ShiftLeft") || keys.has("ShiftRight"),
    mouseX: mouse.active ? mouse.x : 0,
    mouseY: mouse.active ? mouse.y : 0,
  };
}

function tryDrop() {
  const result = dropWater(sortie);
  if (!result) return;
  playDrop();
  const good = result.kind === "direct" || result.kind === "ring";
  setTimeout(() => playSplash(good), 620);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  keys.add(event.code);
  ensureAudio();
  if (event.code === "Enter") {
    if (sortie.mode === "title") startSortie(sortie);
    else if (sortie.mode === "paused") sortie.mode = "flying";
    else if (sortie.verdict) reset();
  }
  if (event.code === "KeyP") {
    if (sortie.mode === "flying") sortie.mode = "paused";
    else if (sortie.mode === "paused") sortie.mode = "flying";
  }
  if (event.code === "KeyR") reset();
  if (event.code === "Space" && sortie.mode === "flying") tryDrop();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  mouse.active = true;
});
canvas.addEventListener("pointerleave", () => { mouse.active = false; });
canvas.addEventListener("pointerdown", () => {
  ensureAudio();
  if (sortie.mode === "title") startSortie(sortie);
  else if (sortie.verdict) reset();
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (sortie.mode === "title") sortie.time += elapsed; // title smoke drifts
  accumulator += elapsed;
  // Screenshot states hold their moment still; live play steps fixed.
  while (!shot && accumulator >= STEP) {
    stepSortie(sortie, readInput(), STEP);
    accumulator -= STEP;
  }
  if (shot) accumulator = 0;
  if (sortie.scooping && !wasScooping) playScoop();
  wasScooping = sortie.scooping;
  if (sortie.verdict && !verdictPlayed) {
    verdictPlayed = true;
    playVerdict(sortie.mode === "landed");
  }
  updateAudio(sortie);
  render(ctx, sortie);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A handle for the headless smoke test and curious pilots alike.
window.__emberline = {
  get sortie() { return sortie; },
  drop: tryDrop,
  reset,
};
