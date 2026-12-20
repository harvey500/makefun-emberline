// Emberline renderer: a chase camera over a sunset valley.
// Everything is canvas-drawn — sky, ridges, pines, smoke, the bomber
// herself and the lit instrument panel she is flown by.

import { VIEW, PLANE, MISSION } from "./config.js";
import { objectiveBrief } from "./engine.js";

const W = VIEW.width, H = VIEW.height, HORIZON = VIEW.horizon;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function project(sortie, x, z, alt = 0) {
  const dz = z - sortie.z;
  if (dz < -80) return null;
  const scale = 520 / (dz + 260);
  const sx = W / 2 + (x - sortie.x) * scale * 2.15 - sortie.heading * 130 * scale;
  const groundY = HORIZON + (sortie.alt * 0.92 + 96) * (260 / (dz + 260));
  return { x: sx, y: groundY - alt * scale * 1.35, scale, dz };
}

function sky(ctx, sortie) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  grad.addColorStop(0, "#2e4a7a");
  grad.addColorStop(0.42, "#7a6a9e");
  grad.addColorStop(0.72, "#e07a4a");
  grad.addColorStop(1, "#f7b267");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, HORIZON + 70);

  // Low sun, west of the valley, with a smoke-hazed halo.
  const sunX = W * 0.78 - sortie.heading * 220 - sortie.x * 0.08;
  const halo = ctx.createRadialGradient(sunX, 238, 8, sunX, 238, 190);
  halo.addColorStop(0, "rgba(255,214,140,0.95)");
  halo.addColorStop(0.25, "rgba(255,160,80,0.45)");
  halo.addColorStop(1, "rgba(255,140,60,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, 30, 400, 400);
  ctx.fillStyle = "#ffe3a3";
  ctx.beginPath(); ctx.arc(sunX, 238, 34, 0, Math.PI * 2); ctx.fill();

  // Clouds drift with the wind the pilot is fighting.
  ctx.fillStyle = "rgba(255,226,200,0.75)";
  for (const cloud of sortie.world.clouds) {
    const p = project(sortie, cloud.x, cloud.z, cloud.alt);
    if (!p || p.dz > 5200) continue;
    const r = 46 * cloud.scale * p.scale + 8;
    if (r < 4) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.9, r * 0.52, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.8, p.y + r * 0.16, r * 1.2, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function ridge(ctx, sortie, side, baseY, colour, jag) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  const shift = -sortie.x * 0.22 - sortie.heading * 160;
  ctx.moveTo(side < 0 ? 0 : W, H);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const px = side < 0 ? t * W * 0.46 : W - t * W * 0.46;
    const peak = Math.sin(i * 2.7 + side * 3 + sortie.seed) * jag
      + Math.sin(i * 5.1 + side) * jag * 0.45;
    const py = baseY + t * 150 - Math.abs(peak) + shift * 0.02;
    ctx.lineTo(px + shift * (1 - t) * 0.3, py);
  }
  ctx.lineTo(side < 0 ? W * 0.46 : W * 0.54, H);
  ctx.closePath(); ctx.fill();
}

function valleyFloor(ctx, sortie) {
  ctx.fillStyle = "#4c6832";
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Alternating mown / scrub bands rushing under the plane give speed.
  const band = 220;
  const start = sortie.z - 40;
  for (let i = 16; i >= 0; i--) {
    const z0 = start + i * band, z1 = z0 + band;
    const aL = project(sortie, -PLANE.valleyHalf - 260, z0);
    const aR = project(sortie, PLANE.valleyHalf + 260, z0);
    const bL = project(sortie, -PLANE.valleyHalf - 260, z1);
    const bR = project(sortie, PLANE.valleyHalf + 260, z1);
    if (!aL || !bL) continue;
    ctx.fillStyle = (Math.floor(z0 / band) % 2 === 0) ? "#567236" : "#6d8c46";
    ctx.beginPath();
    ctx.moveTo(aL.x, aL.y); ctx.lineTo(aR.x, aR.y);
    ctx.lineTo(bR.x, bR.y); ctx.lineTo(bL.x, bL.y);
    ctx.closePath(); ctx.fill();
  }
  // The river that feeds the lakes, winding down the valley.
  ctx.strokeStyle = "rgba(94,178,214,0.85)";
  ctx.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const z0 = sortie.z + i * 190, z1 = z0 + 190;
    const x0 = Math.sin(z0 / 950 + sortie.seed) * 150;
    const x1 = Math.sin(z1 / 950 + sortie.seed) * 150;
    const a = project(sortie, x0, z0), b = project(sortie, x1, z1);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(26 * a.scale, 1, 30);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function drawPine(ctx, p, item) {
  const h = 64 * item.scale * p.scale + 3;
  if (h < 4) return;
  ctx.fillStyle = "#4a3220";
  ctx.fillRect(p.x - h * 0.03, p.y - h * 0.22, h * 0.06, h * 0.22);
  const tones = ["#2d5426", "#38652c", "#24471f"];
  ctx.fillStyle = tones[Math.floor(item.tone * 3) % 3];
  for (let tier = 0; tier < 3; tier++) {
    const wdt = h * (0.52 - tier * 0.13);
    const yBase = p.y - h * (0.16 + tier * 0.26);
    ctx.beginPath();
    ctx.moveTo(p.x - wdt / 2, yBase);
    ctx.lineTo(p.x + wdt / 2, yBase);
    ctx.lineTo(p.x, yBase - h * 0.42);
    ctx.closePath(); ctx.fill();
  }
}

function drawScenery(ctx, sortie) {
  for (const item of sortie.world.scenery) {
    const dz = item.z - sortie.z;
    if (dz < -40 || dz > 3400) continue;
    const p = project(sortie, item.x, item.z);
    if (!p || p.x < -90 || p.x > W + 90) continue;
    if (item.kind === "pine") { drawPine(ctx, p, item); continue; }
    const s = item.scale * p.scale;
    if (s < 0.02) continue;
    if (item.kind === "rock") {
      ctx.fillStyle = "#7a6a5e";
      ctx.beginPath();
      ctx.moveTo(p.x - 34 * s, p.y); ctx.lineTo(p.x - 12 * s, p.y - 40 * s);
      ctx.lineTo(p.x + 18 * s, p.y - 30 * s); ctx.lineTo(p.x + 36 * s, p.y);
      ctx.closePath(); ctx.fill();
    } else if (item.kind === "cabin") {
      ctx.fillStyle = "#8a5a34";
      ctx.fillRect(p.x - 26 * s, p.y - 24 * s, 52 * s, 24 * s);
      ctx.fillStyle = "#5d3a20";
      ctx.beginPath();
      ctx.moveTo(p.x - 32 * s, p.y - 24 * s); ctx.lineTo(p.x, p.y - 44 * s);
      ctx.lineTo(p.x + 32 * s, p.y - 24 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd98a";
      ctx.fillRect(p.x - 6 * s, p.y - 16 * s, 10 * s, 10 * s);
    } else {
      ctx.strokeStyle = "#4a3a2c"; ctx.lineWidth = Math.max(1, 4 * s);
      ctx.beginPath();
      ctx.moveTo(p.x - 16 * s, p.y); ctx.lineTo(p.x, p.y - 78 * s);
      ctx.lineTo(p.x + 16 * s, p.y); ctx.stroke();
      ctx.fillStyle = "#a4713e";
      ctx.fillRect(p.x - 18 * s, p.y - 98 * s, 36 * s, 24 * s);
      ctx.fillStyle = "#6b4423";
      ctx.beginPath();
      ctx.moveTo(p.x - 22 * s, p.y - 98 * s); ctx.lineTo(p.x, p.y - 116 * s);
      ctx.lineTo(p.x + 22 * s, p.y - 98 * s); ctx.closePath(); ctx.fill();
    }
  }
}

function targetRing(ctx, p, radius, colour, label, pulse) {
  const rx = Math.max(10, radius * p.scale * 2.15);
  const ry = rx * 0.27;
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = clamp(5 * p.scale, 1.6, 5);
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -pulse * 26;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.34, ry * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (label && p.dz < 2600) {
    ctx.font = `bold ${clamp(30 * p.scale, 12, 24)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(20,12,6,0.55)";
    const wdt = ctx.measureText(label).width + 18;
    ctx.fillRect(p.x - wdt / 2, p.y - ry - 42, wdt, 28);
    ctx.fillStyle = "#ffe9c4";
    ctx.fillText(label, p.x, p.y - ry - 21);
  }
  return { rx, ry };
}

function drawLake(ctx, sortie, objective, isNext) {
  const p = project(sortie, objective.x, objective.z);
  if (!p || p.dz > 4200) return;
  const rx = clamp(objective.radius * p.scale * 2.15, 14, 450);
  const ry = rx * 0.3;
  const grad = ctx.createRadialGradient(p.x, p.y - ry * 0.3, 4, p.x, p.y, rx);
  grad.addColorStop(0, "#bfe8f5");
  grad.addColorStop(0.55, "#5eb2d6");
  grad.addColorStop(1, "#2e7ba6");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,240,210,0.8)";
  ctx.lineWidth = clamp(3 * p.scale, 1, 3);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  // Sun glitter lane.
  ctx.strokeStyle = "rgba(255,225,160,0.55)";
  for (let i = 0; i < 5; i++) {
    const gy = p.y - ry * 0.55 + i * ry * 0.28;
    const gw = rx * (0.24 + 0.1 * Math.sin(sortie.time * 2 + i * 2.1));
    ctx.beginPath(); ctx.moveTo(p.x + rx * 0.22 - gw / 2, gy);
    ctx.lineTo(p.x + rx * 0.22 + gw / 2, gy); ctx.stroke();
  }
  if (isNext) {
    targetRing(ctx, p, objective.radius * 0.82, "#9fe8ff",
      `SCOOP · ${objective.name}`, sortie.time);
  }
}

function drawFire(ctx, sortie, objective, isNext) {
  const p = project(sortie, objective.x, objective.z);
  if (!p || p.dz > 4600) return;
  const rx = Math.max(12, objective.radius * p.scale * 2.15);
  const ry = rx * 0.28;
  // Scorched earth, then the living fire inside it.
  ctx.fillStyle = objective.done && objective.result !== "missed" ? "#3d4a30" : "#2b1c12";
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 1.25, ry * 1.25, 0, 0, Math.PI * 2); ctx.fill();
  if (objective.done) {
    if (objective.result && objective.result !== "missed") {
      ctx.fillStyle = "rgba(190,220,235,0.5)";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.7, ry * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  // Flame tongues, flickering on a seeded rhythm.
  const tongues = 15;
  for (let i = 0; i < tongues; i++) {
    const a = (i / tongues) * Math.PI * 2 + objective.index;
    const fx = p.x + Math.cos(a) * rx * 0.62;
    const fy = p.y + Math.sin(a) * ry * 0.62;
    const flick = 0.75 + 0.45 * Math.sin(sortie.time * 9 + i * 2.39);
    const fh = (54 + 30 * Math.sin(i * 3.7)) * p.scale * flick * objective.intensity + 4;
    const fw = Math.max(3, 17 * p.scale);
    const flame = ctx.createLinearGradient(fx, fy, fx, fy - fh);
    flame.addColorStop(0, "#ff5a1f");
    flame.addColorStop(0.55, "#ff9a2e");
    flame.addColorStop(1, "#ffd23e");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(fx - fw / 2, fy);
    ctx.quadraticCurveTo(fx - fw * 0.2, fy - fh * 0.6, fx + fw * 0.16, fy - fh);
    ctx.quadraticCurveTo(fx + fw * 0.42, fy - fh * 0.55, fx + fw / 2, fy);
    ctx.closePath(); ctx.fill();
  }
  // Smoke column leaning with the same wind that drifts the drop.
  for (let i = 0; i < 11; i++) {
    const rise = i / 11;
    const sx = p.x + sortie.wind * rise * 9 * p.scale
      + Math.sin(sortie.time * 0.7 + i * 1.7) * 13 * p.scale;
    const sy = p.y - (40 + rise * 280) * p.scale;
    const sr = (20 + rise * 62) * p.scale + 3;
    ctx.fillStyle = `rgba(${86 - i * 2},${72 - i * 2},${66 - i * 2},${0.34 - rise * 0.2})`;
    ctx.beginPath(); ctx.ellipse(sx, sy, sr * 1.35, sr * 0.66, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (isNext) {
    targetRing(ctx, p, objective.radius, "#ffb03a",
      `DROP · ${objective.name}`, sortie.time);
  }
}

function drawStrip(ctx, sortie, objective, isNext) {
  const near = project(sortie, objective.x, objective.z - 240);
  const far = project(sortie, objective.x, objective.z + 240);
  if (!near || !far || near.dz > 4600) return;
  const halfNear = 52 * near.scale * 2.15, halfFar = 52 * far.scale * 2.15;
  ctx.fillStyle = "#4c443c";
  ctx.beginPath();
  ctx.moveTo(near.x - halfNear, near.y); ctx.lineTo(near.x + halfNear, near.y);
  ctx.lineTo(far.x + halfFar, far.y); ctx.lineTo(far.x - halfFar, far.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f5eeda"; ctx.lineWidth = clamp(4 * near.scale, 1.2, 4);
  ctx.beginPath(); ctx.moveTo(near.x - halfNear, near.y); ctx.lineTo(far.x - halfFar, far.y);
  ctx.moveTo(near.x + halfNear, near.y); ctx.lineTo(far.x + halfFar, far.y); ctx.stroke();
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = "#ffe9a8";
  for (let i = 0; i < 7; i++) {
    const p = project(sortie, objective.x, objective.z - 200 + i * 62);
    if (p) ctx.fillRect(p.x - 3 * p.scale, p.y - 2, Math.max(2, 6 * p.scale), Math.max(2, 14 * p.scale));
  }
  for (let i = -2; i <= 2; i++) {
    const p = project(sortie, objective.x + i * 17, objective.z - 228);
    if (p) ctx.fillRect(p.x - 4 * p.scale, p.y - 3, Math.max(2, 8 * p.scale), Math.max(2, 22 * p.scale));
  }
  // Hangar and windsock, orange against the dusk.
  const hangar = project(sortie, objective.x - 150, objective.z + 40);
  if (hangar) {
    const s = hangar.scale;
    ctx.fillStyle = "#7a4a28";
    ctx.fillRect(hangar.x - 60 * s, hangar.y - 42 * s, 120 * s, 42 * s);
    ctx.fillStyle = "#a85f2e";
    ctx.beginPath();
    ctx.moveTo(hangar.x - 68 * s, hangar.y - 42 * s);
    ctx.quadraticCurveTo(hangar.x, hangar.y - 86 * s, hangar.x + 68 * s, hangar.y - 42 * s);
    ctx.closePath(); ctx.fill();
  }
  const sock = project(sortie, objective.x + 105, objective.z - 160);
  if (sock) {
    const s = sock.scale;
    ctx.strokeStyle = "#e8ddc8"; ctx.lineWidth = Math.max(1, 3 * s);
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - 56 * s); ctx.stroke();
    ctx.fillStyle = "#ff7a2e";
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - 56 * s);
    ctx.lineTo(sock.x + (34 + sortie.wind) * s, sock.y - 49 * s);
    ctx.lineTo(sock.x, sock.y - 42 * s);
    ctx.closePath(); ctx.fill();
  }
  if (isNext) {
    const p = project(sortie, objective.x, objective.z);
    if (p) targetRing(ctx, p, objective.radius, "#b8ff9f", "LAND · Emberline Strip", sortie.time);
  }
}

function drawObjectives(ctx, sortie) {
  const sorted = [...sortie.world.objectives].sort((a, b) => b.z - a.z);
  for (const objective of sorted) {
    const isNext = sortie.objective === objective;
    if (objective.kind === "lake") drawLake(ctx, sortie, objective, isNext);
    else if (objective.kind === "fire") drawFire(ctx, sortie, objective, isNext);
    else drawStrip(ctx, sortie, objective, isNext);
  }
}

function drawDropFx(ctx, sortie) {
  const fx = sortie.dropFx;
  if (fx) {
    const fall = clamp(fx.t / 0.85, 0, 1);
    const z = fx.z + (fx.hitZ - fx.z) * fall;
    const x = fx.x + (fx.hitX - fx.x) * fall;
    const alt = fx.alt * (1 - fall * fall);
    const p = project(sortie, x, z, alt);
    if (p) {
      const wdt = (30 + fall * 90) * p.scale + 8;
      const curtain = ctx.createLinearGradient(p.x, p.y - 70 * p.scale, p.x, p.y + 30 * p.scale);
      curtain.addColorStop(0, "rgba(220,245,255,0.15)");
      curtain.addColorStop(1, "rgba(140,210,245,0.85)");
      ctx.fillStyle = curtain;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.32, p.y - 76 * p.scale);
      ctx.lineTo(p.x + wdt * 0.32, p.y - 76 * p.scale);
      ctx.lineTo(p.x + wdt / 2, p.y + 26 * p.scale);
      ctx.lineTo(p.x - wdt / 2, p.y + 26 * p.scale);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(240,252,255,0.9)";
      for (let i = 0; i < 22; i++) {
        const dx = Math.sin(i * 12.9898) * wdt * 0.48;
        const dy = ((i * 37) % 60) * p.scale;
        ctx.fillRect(p.x + dx, p.y - 40 * p.scale + dy, 2.4, 5);
      }
    }
  }
  const splash = sortie.splashFx;
  if (splash) {
    const p = project(sortie, splash.x, splash.z);
    if (p) {
      const grow = 1 + splash.t * 1.7;
      ctx.fillStyle = `rgba(225,245,255,${Math.max(0, 0.65 - splash.t * 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 95 * p.scale * grow + 8, 26 * p.scale * grow + 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (sortie.scooping) {
    // Twin rooster tails off the scoops.
    ctx.strokeStyle = "rgba(235,250,255,0.9)";
    ctx.lineWidth = 5; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + side * 96, 548);
      ctx.quadraticCurveTo(W / 2 + side * 210, 520, W / 2 + side * 320, 576);
      ctx.stroke();
    }
  }
}

export function drawBomber(ctx, sortie) {
  const cx = W / 2 + sortie.bank * 26;
  const cy = 492 - sortie.pitch * 20 + Math.sin(sortie.time * 2.1) * 2.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sortie.bank * 0.72);

  // Shadow of the wing on the valley, far below in spirit.
  ctx.fillStyle = "rgba(30,20,10,0.28)";
  ctx.beginPath(); ctx.ellipse(6, 118 - sortie.alt * 0.12, 190, 20, 0, 0, Math.PI * 2); ctx.fill();

  // Main wing: high, straight, orange tips, white centre section.
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#e85d1f"); wing.addColorStop(0.24, "#f7f2e6");
  wing.addColorStop(0.5, "#fffaf0"); wing.addColorStop(0.76, "#f7f2e6");
  wing.addColorStop(1, "#e85d1f");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-262, -34); ctx.lineTo(-70, -58); ctx.lineTo(70, -58); ctx.lineTo(262, -34);
  ctx.lineTo(248, -8); ctx.lineTo(64, -26); ctx.lineTo(-64, -26); ctx.lineTo(-248, -8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,14,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  // Aileron lines and navigation lights.
  ctx.strokeStyle = "rgba(90,40,14,0.4)";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 150, -44); ctx.lineTo(side * 150, -16); ctx.stroke();
    ctx.fillStyle = side < 0 ? "#ff3b30" : "#35e065";
    ctx.beginPath(); ctx.arc(side * 256, -24, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(side * 256, -24, 2.4, 0, Math.PI * 2); ctx.fill();
  }

  // Twin floats on struts — she scoops on these.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#6b4423"; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 52, 22); ctx.lineTo(side * 96, 74);
    ctx.moveTo(side * 30, 34); ctx.lineTo(side * 96, 74);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 66, 0, 96);
    floatGrad.addColorStop(0, "#fff6e8"); floatGrad.addColorStop(1, "#d94f16");
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 62, 78);
    ctx.quadraticCurveTo(side * 96, 62, side * 140, 74);
    ctx.quadraticCurveTo(side * 146, 90, side * 112, 94);
    ctx.lineTo(side * 70, 92);
    ctx.quadraticCurveTo(side * 56, 88, side * 62, 78);
    ctx.closePath(); ctx.fill();
  }

  // Fuselage from behind: broad shoulders tapering to the tail.
  const body = ctx.createLinearGradient(-64, 0, 64, 0);
  body.addColorStop(0, "#c94a14"); body.addColorStop(0.3, "#f4762a");
  body.addColorStop(0.52, "#ffb03a"); body.addColorStop(0.74, "#f4762a");
  body.addColorStop(1, "#c94a14");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-58, -46);
  ctx.quadraticCurveTo(-66, 18, -34, 52);
  ctx.quadraticCurveTo(-16, 72, 0, 74);
  ctx.quadraticCurveTo(16, 72, 34, 52);
  ctx.quadraticCurveTo(66, 18, 58, -46);
  ctx.quadraticCurveTo(30, -66, 0, -66);
  ctx.quadraticCurveTo(-30, -66, -58, -46);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,14,0.5)"; ctx.stroke();

  // Canopy glass with the pilot's helmet inside.
  const glass = ctx.createLinearGradient(0, -84, 0, -34);
  glass.addColorStop(0, "#bfe6f5"); glass.addColorStop(1, "#2e5a7a");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-34, -40);
  ctx.quadraticCurveTo(-36, -82, 0, -86);
  ctx.quadraticCurveTo(36, -82, 34, -40);
  ctx.quadraticCurveTo(0, -30, -34, -40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f7f2e6";
  ctx.beginPath(); ctx.arc(0, -58, 13, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#e85d1f";
  ctx.fillRect(-13, -60, 26, 5);

  // Radial cowl and blurred prop disc ahead of the canopy.
  ctx.fillStyle = "rgba(40,30,24,0.22)";
  ctx.beginPath(); ctx.ellipse(0, -94, 44, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(40,30,24,0.42)"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, -94, 44, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath(); ctx.arc(0, -96, 9, 0, Math.PI * 2); ctx.fill();

  // Tank doors under the belly, blue when she carries a load.
  ctx.fillStyle = sortie.water > 4 ? "#2e7ba6" : "#8a5a34";
  ctx.beginPath();
  ctx.moveTo(-30, 40); ctx.lineTo(30, 40); ctx.lineTo(18, 66); ctx.lineTo(-18, 66);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,40,60,0.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(0, 66); ctx.stroke();

  // Tailplane and fin, registration on the rudder.
  ctx.fillStyle = "#f7f2e6";
  ctx.beginPath();
  ctx.moveTo(-96, 66); ctx.lineTo(-18, 52); ctx.lineTo(18, 52); ctx.lineTo(96, 66);
  ctx.lineTo(88, 82); ctx.lineTo(-88, 82); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e85d1f";
  ctx.beginPath();
  ctx.moveTo(-7, 76); ctx.lineTo(-7, 6); ctx.quadraticCurveTo(0, -4, 9, 8);
  ctx.lineTo(12, 76); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(2, 46); ctx.rotate(Math.PI / 2);
  ctx.font = "bold 11px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#fff6e8"; ctx.fillText("EMBER-1", 0, 4);
  ctx.restore();

  ctx.restore();
}

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.fillStyle = "rgba(24,16,10,0.82)";
  ctx.strokeStyle = "rgba(255,176,58,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
}

function gauge(ctx, x, y, label, value, unit, colour = "#ffe9c4") {
  ctx.textAlign = "center";
  ctx.font = "bold 12px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText(label, x, y);
  ctx.font = "bold 34px Georgia, serif"; ctx.fillStyle = colour;
  ctx.fillText(value, x, y + 36);
  ctx.font = "12px Georgia, serif"; ctx.fillStyle = "#e8c99a";
  ctx.fillText(unit, x, y + 54);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.textAlign = "left";
  ctx.font = "bold 12px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = "rgba(255,240,215,0.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * clamp(frac, 0, 1)), 13, 6); ctx.fill();
  }
  ctx.textAlign = "right";
  ctx.font = "bold 13px Georgia, serif"; ctx.fillStyle = "#ffe9c4";
  ctx.fillText(`${Math.round(frac * 100)}%`, x + w, y - 4);
}

export function headingDeg(sortie) {
  return Math.round(((sortie.heading * 180) / Math.PI + 360) % 360) % 360;
}

function drawHud(ctx, sortie) {
  // Objective banner, top left.
  panel(ctx, 22, 20, 428, 58);
  ctx.textAlign = "left";
  ctx.font = "bold 13px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText("EMBERLINE · WILDFIRE SORTIE", 38, 42);
  ctx.font = "bold 18px Georgia, serif"; ctx.fillStyle = "#fff3da";
  ctx.fillText(objectiveBrief(sortie), 38, 66);

  // Score block, top right.
  panel(ctx, W - 300, 20, 278, 58);
  ctx.textAlign = "right";
  ctx.font = "bold 13px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText(`FIRES OUT ${sortie.firesOut}/${MISSION.fires}   COMBO ×${sortie.combo}`, W - 40, 42);
  ctx.font = "bold 26px Georgia, serif"; ctx.fillStyle = "#fff3da";
  ctx.fillText(`SCORE ${sortie.score.toLocaleString("en-US")}`, W - 40, 68);

  // Compass tape, top centre: heading you can read at a glance.
  panel(ctx, W / 2 - 170, 20, 340, 46);
  const hdg = headingDeg(sortie);
  ctx.save();
  ctx.beginPath(); ctx.rect(W / 2 - 162, 26, 324, 34); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = W / 2 + d * 2.6;
    const label = deg === 0 ? "N" : deg === 90 ? "E" : deg === 180 ? "S" : deg === 270 ? "W"
      : String(Math.round(deg / 10)).padStart(2, "0");
    ctx.font = deg % 90 === 0 ? "bold 19px Georgia, serif" : "bold 14px Georgia, serif";
    ctx.fillStyle = deg === 0 ? "#ffb03a" : "#e8c99a";
    ctx.fillText(label, x, 52);
    ctx.fillRect(x - 1, 56, 2, 6);
  }
  ctx.restore();
  ctx.fillStyle = "#ff5a1f";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 22); ctx.lineTo(W / 2 + 8, 22); ctx.lineTo(W / 2, 34);
  ctx.closePath(); ctx.fill();

  // Instrument panel along the bottom, lit like a real cockpit at dusk.
  panel(ctx, 22, H - 118, W - 44, 98, 16);
  gauge(ctx, 105, H - 92, "ALTITUDE", String(Math.round(sortie.alt)), "feet");
  gauge(ctx, 235, H - 92, "AIRSPEED", String(Math.round(sortie.speed)), "knots",
    sortie.stalled ? "#ff6a4a" : "#ffe9c4");
  gauge(ctx, 365, H - 92, "HEADING", `${String(hdg).padStart(3, "0")}°`,
    hdg < 45 || hdg > 315 ? "north up the valley" : "off the valley line");

  // Artificial horizon.
  const hx = 492, hy = H - 69, hr = 38;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-sortie.bank * 0.8);
  ctx.fillStyle = "#3d6a9e"; ctx.fillRect(-hr, -hr - sortie.pitch * 16, hr * 2, hr);
  ctx.fillStyle = "#7a4a28"; ctx.fillRect(-hr, -sortie.pitch * 16, hr * 2, hr);
  ctx.fillStyle = "#fff3da"; ctx.fillRect(-hr, -sortie.pitch * 16 - 1.5, hr * 2, 3);
  ctx.restore();
  ctx.strokeStyle = "#ffb03a"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 24, hy); ctx.stroke();

  bar(ctx, 560, H - 88, 250, "WATER TANK — Space drops it", sortie.water / 100, "#4ab2e0");
  bar(ctx, 560, H - 52, 250, "FUEL", sortie.fuel / 100,
    sortie.fuel < 22 ? "#ff6a4a" : "#ffb03a");
  bar(ctx, 850, H - 88, 250, "HULL", sortie.hull / 100,
    sortie.hull < 35 ? "#ff6a4a" : "#8fd45e");
  bar(ctx, 850, H - 52, 250, "THROTTLE — W/S", sortie.throttle, "#e85d1f");

  // Wind readout with an arrow that leans the way the drop will drift.
  ctx.textAlign = "left";
  ctx.font = "bold 13px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText(`WIND ${Math.round(sortie.wind + sortie.gust)} kt →`, 1130, H - 88);
  ctx.font = "12px Georgia, serif"; ctx.fillStyle = "#e8c99a";
  ctx.fillText("aim upwind", 1130, H - 68);
  ctx.fillText(`T+${Math.floor(sortie.time / 60)}:${String(Math.floor(sortie.time % 60)).padStart(2, "0")}`,
    1130, H - 44);

  if (sortie.stalled && sortie.mode === "flying") {
    ctx.textAlign = "center";
    ctx.font = "bold 30px Georgia, serif"; ctx.fillStyle = "#ff5a1f";
    ctx.fillText("STALL — nose down, throttle up", W / 2, 150);
  }
  if (sortie.scooping) {
    ctx.textAlign = "center";
    ctx.font = "bold 24px Georgia, serif"; ctx.fillStyle = "#9fe8ff";
    ctx.fillText("SCOOPING… hold her steady", W / 2, 150);
  }
  if (sortie.message && !sortie.scooping && sortie.time < sortie.messageUntil
      && sortie.mode === "flying") {
    ctx.font = "bold 21px Georgia, serif";
    const wdt = ctx.measureText(sortie.message).width + 36;
    panel(ctx, W / 2 - wdt / 2, 108, wdt, 40, 20);
    ctx.textAlign = "center"; ctx.fillStyle = "#fff3da";
    ctx.fillText(sortie.message, W / 2, 135);
  }
}

function drawRouteMap(ctx, sortie) {
  // A slim route strip down the right edge: lakes blue, fires orange.
  const x = W - 44, top = 110, bottom = H - 150;
  panel(ctx, x - 14, top - 16, 40, bottom - top + 32, 12);
  ctx.strokeStyle = "rgba(255,233,196,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 6, bottom); ctx.lineTo(x + 6, top); ctx.stroke();
  for (const objective of sortie.world.objectives) {
    const t = clamp(objective.z / sortie.world.length, 0, 1);
    const y = bottom - t * (bottom - top);
    ctx.fillStyle = objective.done ? "rgba(200,200,190,0.45)"
      : objective.kind === "fire" ? "#ff7a2e"
      : objective.kind === "lake" ? "#4ab2e0" : "#b8ff9f";
    ctx.beginPath(); ctx.arc(x + 6, y, objective === sortie.objective ? 7 : 4.6, 0, Math.PI * 2); ctx.fill();
  }
  const t = clamp(sortie.z / sortie.world.length, 0, 1);
  const y = bottom - t * (bottom - top);
  ctx.fillStyle = "#fff3da";
  ctx.beginPath();
  ctx.moveTo(x + 6, y - 9); ctx.lineTo(x - 2, y + 7); ctx.lineTo(x + 14, y + 7);
  ctx.closePath(); ctx.fill();
}

function drawTitle(ctx, sortie) {
  ctx.fillStyle = "rgba(18,10,6,0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.font = "bold 92px Georgia, serif";
  ctx.fillStyle = "#ffb03a";
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText("EMBERLINE", W / 2, 168);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = "italic 30px Georgia, serif"; ctx.fillStyle = "#fff3da";
  ctx.fillText("Wildfire Water Bomber — eight fires before dark", W / 2, 212);

  panel(ctx, W / 2 - 430, 246, 860, 196, 18);
  ctx.font = "21px Georgia, serif"; ctx.fillStyle = "#f3e2c7";
  const lines = [
    "Skim a lake low and slow to scoop a full tank, climb to the smoke,",
    "and drop inside the ring — lead the fire, aim upwind of the drift.",
    "Heat cooks the hull, ridges scrape it, fuel is finite. Put out all",
    "eight fires, then bring her home slow and level to Emberline Strip.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 292 + i * 34));
  ctx.font = "bold 20px Georgia, serif"; ctx.fillStyle = "#9fe8ff";
  ctx.fillText("W/S throttle · A/D bank · ↑/↓ pitch · mouse steers · Space drop · Shift boost", W / 2, 428);

  ctx.font = "bold 30px Georgia, serif"; ctx.fillStyle = "#ffd23e";
  const blink = 0.65 + 0.35 * Math.sin(sortie.time * 3.4);
  ctx.globalAlpha = blink;
  ctx.fillText("Press Enter or click to take off", W / 2, 540);
  ctx.globalAlpha = 1;
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#e8c99a";
  ctx.fillText(`Seed ${sortie.seed} — add ?seed=N for a different fire season · P pause · R restart`, W / 2, 574);
}

function drawVerdict(ctx, sortie) {
  const v = sortie.verdict;
  if (!v) return;
  ctx.fillStyle = "rgba(18,10,6,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 120, 720, 440, 20);
  ctx.textAlign = "center";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillStyle = sortie.mode === "landed" ? "#b8ff9f" : "#ff8a5a";
  ctx.fillText(v.headline, W / 2, 196);
  ctx.font = "italic 21px Georgia, serif"; ctx.fillStyle = "#f3e2c7";
  ctx.fillText(v.detail, W / 2, 232);
  ctx.font = "bold 58px Georgia, serif"; ctx.fillStyle = "#ffd23e";
  ctx.fillText(v.score.toLocaleString("en-US"), W / 2, 312);
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#ffb03a";
  ctx.fillText("FINAL SCORE", W / 2, 340);
  ctx.font = "21px Georgia, serif"; ctx.fillStyle = "#fff3da";
  const rows = [
    `Fires out  ${v.firesOut} / ${v.fires}        Drops  ${v.drops}  (hits ${v.hits})`,
    `Scoops  ${v.scoops}        Best combo  ×${v.bestCombo}        Time  ${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, "0")}`,
    `Fuel home  ${v.fuel}%        Hull  ${v.hull}%`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 392 + i * 36));
  ctx.font = "italic 23px Georgia, serif"; ctx.fillStyle = "#9fe8ff";
  ctx.fillText(v.grade, W / 2, 516);
  ctx.font = "bold 22px Georgia, serif"; ctx.fillStyle = "#ffd23e";
  ctx.fillText("Press R or Enter to fly the season again", W / 2, 548);
}

export function render(ctx, sortie) {
  ctx.clearRect(0, 0, W, H);
  sky(ctx, sortie);
  ridge(ctx, sortie, -1, 252, "#4a3d5e", 54);
  ridge(ctx, sortie, 1, 244, "#55436a", 62);
  valleyFloor(ctx, sortie);
  ridge(ctx, sortie, -1, 330, "#33502e", 38);
  ridge(ctx, sortie, 1, 338, "#2b4729", 42);
  drawObjectives(ctx, sortie);
  drawScenery(ctx, sortie);
  drawDropFx(ctx, sortie);
  drawBomber(ctx, sortie);
  if (sortie.mode === "title") { drawTitle(ctx, sortie); return; }
  drawHud(ctx, sortie);
  drawRouteMap(ctx, sortie);
  if (sortie.mode === "paused") {
    ctx.fillStyle = "rgba(18,10,6,0.5)"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.font = "bold 54px Georgia, serif"; ctx.fillStyle = "#fff3da";
    ctx.fillText("Paused — the fires wait for no one", W / 2, 330);
    ctx.font = "22px Georgia, serif"; ctx.fillStyle = "#e8c99a";
    ctx.fillText("P or Enter to resume · R to restart the sortie", W / 2, 374);
  }
  if (sortie.verdict) drawVerdict(ctx, sortie);
}
