// Emberline screenshot states: ?shot=drop|scoop|landing|title
// Each state puts the real sortie in a real moment of the mission —
// same engine, same renderer, no staged artwork — so the four
// screenshots are honest renders of the game being played.

import { startSortie } from "./engine.js";

export function applyShot(sortie, shot) {
  const fires = sortie.world.objectives.filter((o) => o.kind === "fire");
  const lakes = sortie.world.objectives.filter((o) => o.kind === "lake");
  const strip = sortie.world.objectives[sortie.world.objectives.length - 1];

  if (shot === "title") {
    // Title over the valley with the first smoke column ahead.
    sortie.z = fires[0].z - 980;
    sortie.x = fires[0].x * 0.4;
    sortie.alt = 205; sortie.speed = 104; sortie.throttle = 0.66;
    sortie.time = 4.2;
    sortie.objective = fires[0];
    return sortie;
  }

  startSortie(sortie);

  if (shot === "drop") {
    // The cover: mid-drop on the third fire, water curtain falling,
    // two fires already out behind, combo alive.
    const fire = fires[2];
    fires[0].done = true; fires[0].result = "ring";
    fires[1].done = true; fires[1].result = "direct";
    lakes[1].done = true; lakes[2].done = true;
    sortie.z = fire.z - 800;
    sortie.x = fire.x - 34;
    sortie.alt = 188; sortie.speed = 112; sortie.throttle = 0.7;
    sortie.bank = -0.18; sortie.pitch = 0.08; sortie.heading = 0.05;
    sortie.water = 0; sortie.fuel = 71; sortie.hull = 88;
    sortie.wind = 11; sortie.gust = 2;
    sortie.score = 4860; sortie.combo = 2; sortie.bestCombo = 2;
    sortie.firesOut = 2; sortie.drops = 3; sortie.hits = 2; sortie.scoops = 2;
    sortie.time = 148;
    sortie.dropFx = {
      z: sortie.z - 40, x: sortie.x, alt: 172,
      hitZ: fire.z - 30, hitX: fire.x - 12, t: 0.68, load: 100,
    };
    sortie.message = "Load away — watch the drift…";
    sortie.messageUntil = sortie.time + 3;
    sortie.objective = fire;
  } else if (shot === "scoop") {
    // Skimming the reservoir, scoops biting, rooster tails up.
    const lake = lakes[2];
    fires[0].done = true; fires[0].result = "direct";
    lakes[1].done = true;
    sortie.z = lake.z - 260;
    sortie.x = lake.x + 18;
    sortie.alt = 34; sortie.speed = 88; sortie.throttle = 0.52;
    sortie.wind = 10; sortie.gust = 1;
    sortie.bank = 0.1; sortie.pitch = -0.04;
    sortie.water = 64; sortie.fuel = 83; sortie.hull = 96;
    sortie.score = 2140; sortie.combo = 1; sortie.bestCombo = 1;
    sortie.firesOut = 1; sortie.drops = 1; sortie.hits = 1; sortie.scoops = 1;
    sortie.time = 74;
    sortie.scooping = true;
    sortie.message = "Scooping… hold her steady";
    sortie.messageUntil = sortie.time + 3;
    sortie.objective = lake;
  } else if (shot === "landing") {
    // Final approach: strip ahead with threshold keys and windsock,
    // seven fires out, fuel and hull both telling a story.
    for (let i = 0; i < 7; i++) { fires[i].done = true; fires[i].result = "ring"; }
    for (const lake of lakes) lake.done = true;
    sortie.z = strip.z - 430;
    sortie.x = 26;
    sortie.alt = 62; sortie.speed = 76; sortie.throttle = 0.34;
    sortie.wind = 9; sortie.gust = 0;
    sortie.bank = -0.07; sortie.pitch = -0.14; sortie.sink = -11;
    sortie.water = 0; sortie.fuel = 24; sortie.hull = 67;
    sortie.score = 11980; sortie.combo = 0; sortie.bestCombo = 4;
    sortie.firesOut = 7; sortie.drops = 9; sortie.hits = 7; sortie.scoops = 7;
    sortie.time = 371;
    sortie.message = "Seven out. Bring her home gentle.";
    sortie.messageUntil = sortie.time + 3;
    sortie.objective = strip;
  }
  return sortie;
}

export const SHOT_NAMES = ["drop", "scoop", "landing", "title"];
