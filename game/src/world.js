// Emberline world: the seeded valley the sortie flies down.
// A mulberry32 stream lays out pine stands, rock ribs, lakes and the
// eight smoke columns, so ?seed=N always reflys the same fire season.

import { MISSION, FIRE_NAMES, LAKE_NAMES } from "./config.js";

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorld(seed) {
  const rng = makeRng(seed * 2654435761 + 97);
  const objectives = [];
  let z = 0;

  // Wheels-up over Mirror Lake with a full tank: fire one needs no scoop.
  objectives.push({
    kind: "lake", name: LAKE_NAMES[0], z: 420, x: 0, radius: 190,
    done: true, starter: true,
  });

  for (let i = 0; i < MISSION.fires; i++) {
    // After a scoop the pilot needs room to climb back to drop height;
    // later legs tighten, but never below a fair climb-out.
    z += (i === 0 ? MISSION.firstGap : 1720 - i * MISSION.gapShrink) + rng() * 260;
    const fireX = Math.round((rng() * 2 - 1) * 190);
    objectives.push({
      kind: "fire",
      name: FIRE_NAMES[i],
      index: i,
      z: Math.round(z),
      x: fireX,
      radius: MISSION.baseRadius - i * MISSION.radiusShrink,
      intensity: 1 + i * 0.16,
      done: false,
      result: null,
    });
    if (i < MISSION.fires - 1) {
      z += 1280 + rng() * 260;
      objectives.push({
        kind: "lake",
        name: LAKE_NAMES[i + 1],
        z: Math.round(z),
        x: Math.round((rng() * 2 - 1) * 140),
        radius: 212 - i * 6,
        done: false,
      });
    }
  }

  const stripZ = z + 1750;
  objectives.push({
    kind: "strip", name: "Emberline Strip", z: Math.round(stripZ),
    x: 0, radius: 150, done: false,
  });

  // Scenery anchors the renderer projects: pines, ribs, cabins, towers.
  const scenery = [];
  for (let s = 0; s < 900; s++) {
    const sz = rng() * (stripZ + 900);
    const side = rng() < 0.5 ? -1 : 1;
    const sx = side * (120 + rng() * 620);
    // Keep lakes, fire rings and the strip clear of trees and cabins.
    const blocked = objectives.some((o) =>
      Math.abs(o.z - sz) < o.radius + 70 && Math.abs(o.x - sx) < o.radius + 70);
    if (blocked) continue;
    const roll = rng();
    scenery.push({
      kind: roll < 0.72 ? "pine" : roll < 0.86 ? "rock" : roll < 0.95 ? "cabin" : "tower",
      z: sz, x: sx, scale: 0.7 + rng() * 0.9, tone: rng(),
    });
  }
  scenery.sort((a, b) => b.z - a.z);

  const clouds = [];
  for (let c = 0; c < 46; c++) {
    clouds.push({
      z: rng() * (stripZ + 1200),
      x: (rng() * 2 - 1) * 900,
      alt: 330 + rng() * 260,
      scale: 0.7 + rng() * 1.5,
      drift: 2 + rng() * 5,
    });
  }

  return { seed, objectives, scenery, clouds, length: stripZ + 600 };
}

export function nextObjective(world, fromZ) {
  for (const objective of world.objectives) {
    if (!objective.done && objective.z > fromZ - 60) return objective;
  }
  return world.objectives[world.objectives.length - 1];
}

export function objectiveAt(world, kind, z, x, slack = 0) {
  for (const objective of world.objectives) {
    if (objective.kind !== kind || objective.done) continue;
    const dz = objective.z - z;
    const dx = objective.x - x;
    if (Math.abs(dz) <= objective.radius + slack && Math.abs(dx) <= objective.radius + slack) {
      return { objective, dz, dx, dist: Math.hypot(dz, dx) };
    }
  }
  return null;
}
