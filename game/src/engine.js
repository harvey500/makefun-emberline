// Emberline engine: the flight model and the mission rules.
// Pure state in, pure state out — the renderer only ever reads a sortie,
// and the headless autopilot in the tests flies this same code.

import { PLANE, TANK, MISSION, SCORE, WIND } from "./config.js";
import { buildWorld, nextObjective, objectiveAt } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function newSortie(seed = 7) {
  const world = buildWorld(seed);
  return {
    seed,
    world,
    mode: "title", // title | flying | paused | landed | crashed | dry
    time: 0,
    // Aircraft state: z down the valley, x across it, alt above the floor.
    z: 0, x: 0, alt: 150, speed: PLANE.cruiseSpeed,
    heading: 0, bank: 0, pitch: 0, throttle: 0.62, sink: 0,
    fuel: MISSION.fuelStart, hull: MISSION.hullStart, water: TANK.capacity,
    score: 0, combo: 0, bestCombo: 0,
    firesOut: 0, drops: 0, hits: 0, scoops: 0,
    wind: WIND.base, gust: 0, stalled: false, scooping: false,
    dropFx: null, splashFx: null, message: "", messageUntil: 0,
    objective: nextObjective(world, 0),
    verdict: null, log: [],
  };
}

export function startSortie(sortie) {
  if (sortie.mode === "title" || sortie.mode === "paused") sortie.mode = "flying";
  return sortie;
}

function say(sortie, text, seconds = 3.2) {
  sortie.message = text;
  sortie.messageUntil = sortie.time + seconds;
}

function currentWind(sortie) {
  const fireIndex = Math.min(sortie.firesOut, MISSION.fires - 1);
  const base = WIND.base + fireIndex * WIND.perFire;
  const gust = Math.sin((sortie.time / WIND.gustPeriod) * Math.PI * 2 + sortie.seed)
    * WIND.gustAmp * (0.5 + fireIndex * 0.12);
  // Wind blows from the west ridge: positive pushes the plane east (+x).
  return { wind: base, gust, total: base + gust };
}

export function dropWater(sortie) {
  if (sortie.mode !== "flying") return null;
  if (sortie.water < 18) {
    say(sortie, "Tank's near empty — skim a lake to scoop first.");
    return null;
  }
  const load = sortie.water;
  sortie.water = 0;
  sortie.drops += 1;
  // The load falls ahead of the plane: lead grows with speed and height,
  // and the crosswind walks it sideways while it falls. Aim upwind.
  const fallTime = Math.sqrt(Math.max(sortie.alt, 8) / 160);
  const lead = sortie.speed * 0.62 * fallTime;
  const drift = currentWind(sortie).total * 2.6 * fallTime;
  const hitZ = sortie.z + lead;
  const hitX = sortie.x + drift + Math.sin(sortie.heading) * lead * 0.35;
  sortie.dropFx = { z: sortie.z, x: sortie.x, alt: sortie.alt, hitZ, hitX, t: 0, load };

  const found = objectiveAt(sortie.world, "fire", hitZ, hitX, 70);
  let result = { kind: "miss", points: 0, load };
  if (found) {
    const { objective, dist } = found;
    const strength = load / TANK.capacity;
    let points = 0, kind = "splash";
    if (dist <= objective.radius * 0.34 && strength > 0.8) {
      points = SCORE.directHit + SCORE.centreBonus; kind = "direct";
    } else if (dist <= objective.radius) {
      points = SCORE.ringHit; kind = "ring";
    } else if (dist <= objective.radius + 70) {
      points = SCORE.splash; kind = "splash";
    }
    points = Math.round(points * (0.45 + 0.55 * strength));
    if (kind !== "splash" || strength > 0.55) {
      objective.done = true;
      objective.result = kind;
      sortie.firesOut += 1;
      sortie.hits += 1;
      sortie.combo += 1;
      sortie.bestCombo = Math.max(sortie.bestCombo, sortie.combo);
      points += (sortie.combo - 1) * SCORE.comboStep;
      say(sortie, kind === "direct"
        ? `Dead centre on ${objective.name}! +${points}`
        : `${objective.name} is out. +${points}`);
    } else {
      say(sortie, `Only the edge of ${objective.name} — it still burns. +${points}`);
      sortie.combo = 0;
    }
    sortie.score += points;
    result = { kind, points, load, objective: objective.name, dist: Math.round(dist) };
    sortie.splashFx = { z: hitZ, x: hitX, t: 0, kind };
  } else {
    sortie.combo = 0;
    say(sortie, "That load fell on bare rock. Lead the smoke, mind the wind.");
    sortie.splashFx = { z: hitZ, x: hitX, t: 0, kind: "miss" };
  }
  sortie.log.push({ at: Math.round(sortie.time), event: "drop", ...result });
  sortie.objective = nextObjective(sortie.world, sortie.z);
  return result;
}

function finish(sortie, mode, headline, detail) {
  sortie.mode = mode;
  const fuelBonus = Math.round(sortie.fuel) * SCORE.fuelPerPoint;
  const hullBonus = Math.round(sortie.hull) * SCORE.hullPerPoint;
  if (mode === "landed") sortie.score += fuelBonus + hullBonus;
  sortie.verdict = {
    headline, detail,
    firesOut: sortie.firesOut, fires: MISSION.fires,
    drops: sortie.drops, hits: sortie.hits, scoops: sortie.scoops,
    bestCombo: sortie.bestCombo, score: sortie.score,
    fuel: Math.round(sortie.fuel), hull: Math.round(sortie.hull),
    seconds: Math.round(sortie.time),
    grade: gradeFor(sortie),
  };
  sortie.log.push({ at: Math.round(sortie.time), event: mode });
}

function gradeFor(sortie) {
  if (sortie.mode === "crashed") return "The valley keeps this one.";
  if (sortie.firesOut === MISSION.fires && sortie.hull > 70) return "Chief pilot material.";
  if (sortie.firesOut >= 6) return "The lookout tower salutes you.";
  if (sortie.firesOut >= 4) return "Half the valley breathes again.";
  if (sortie.firesOut >= 1) return "Smoke still rises, but so did you.";
  return "A scenic flight. The fires noticed.";
}

export function stepSortie(sortie, input, dt) {
  if (sortie.mode !== "flying") return sortie;
  dt = clamp(dt, 0, 0.05);
  sortie.time += dt;

  // Throttle, bank and pitch chase the stick; the mouse adds its lean.
  if (input.throttleUp) sortie.throttle = clamp(sortie.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) sortie.throttle = clamp(sortie.throttle - dt * 0.55, 0, 1);
  const bankTarget = clamp((input.bank || 0) + (input.mouseX || 0) * 0.7, -1, 1) * PLANE.maxBank;
  sortie.bank = lerp(sortie.bank, bankTarget, 1 - Math.exp(-dt * 4.2));
  const pitchTarget = clamp((input.pitch || 0) + (input.mouseY || 0) * 0.6, -1, 1);
  sortie.pitch = lerp(sortie.pitch, pitchTarget, 1 - Math.exp(-dt * 3.4));

  // Speed: throttle sets the target, climbing bleeds it, diving feeds it.
  const boost = input.boost && sortie.fuel > 0;
  const targetSpeed = lerp(PLANE.minSpeed, boost ? PLANE.boostSpeed : PLANE.maxSpeed,
    sortie.throttle) - sortie.pitch * 26;
  sortie.speed = lerp(sortie.speed, clamp(targetSpeed, 18, PLANE.boostSpeed),
    1 - Math.exp(-dt * 0.85));
  sortie.stalled = sortie.speed < PLANE.stallSpeed;

  // Heading turns with bank; the valley runs north (heading 0).
  sortie.heading = clamp(sortie.heading + Math.sin(sortie.bank) * PLANE.turnRate * dt,
    -0.85, 0.85);
  if (!input.bank && !input.mouseX) sortie.heading = lerp(sortie.heading, 0, dt * 0.35);

  const { wind, gust, total } = currentWind(sortie);
  sortie.wind = wind; sortie.gust = gust;

  const forward = Math.cos(sortie.heading) * sortie.speed * 1.55;
  const lateral = Math.sin(sortie.heading) * sortie.speed * 1.35
    + Math.sin(sortie.bank) * 26 + total * 0.85;
  sortie.z += forward * dt;
  sortie.x += lateral * dt;

  // Altitude: pitch climbs, a stall drops the nose whether you like it.
  const lift = sortie.stalled ? -58 : sortie.pitch * PLANE.climbRate
    * clamp(sortie.speed / PLANE.cruiseSpeed, 0.45, 1.35);
  sortie.sink = lerp(sortie.sink, lift, 1 - Math.exp(-dt * 2.6));
  sortie.alt = clamp(sortie.alt + sortie.sink * dt, 0, PLANE.maxAlt);

  // Fuel burns with throttle; boost drinks it.
  sortie.fuel = Math.max(0, sortie.fuel
    - dt * (MISSION.fuelBurn * (0.35 + sortie.throttle) + (boost ? MISSION.boostBurn : 0)));
  if (sortie.fuel <= 0) sortie.throttle = Math.min(sortie.throttle, 0.12);

  // Ridge scrape: the valley walls are not scenery.
  if (Math.abs(sortie.x) > PLANE.valleyHalf) {
    sortie.x = clamp(sortie.x, -PLANE.valleyHalf - 40, PLANE.valleyHalf + 40);
    sortie.hull -= MISSION.ridgeRate * dt;
    if (sortie.time % 1 < dt) say(sortie, "Ridge! Bank back into the valley.", 1.4);
  }

  // Scooping: low, slow enough, over a lake that still has water to give.
  sortie.scooping = false;
  const lake = objectiveAt(sortie.world, "lake", sortie.z, sortie.x, 30);
  if (lake && sortie.alt <= TANK.scoopAlt && sortie.speed <= TANK.scoopMaxSpeed
      && sortie.water < TANK.capacity) {
    const before = sortie.water;
    sortie.water = clamp(sortie.water + TANK.scoopRate * dt, 0, TANK.capacity);
    sortie.scooping = true;
    sortie.speed = Math.max(PLANE.stallSpeed + 6, sortie.speed - dt * 9);
    if (before < TANK.capacity && sortie.water >= TANK.capacity) {
      lake.objective.done = true;
      sortie.scoops += 1;
      if (sortie.hull > 92) sortie.score += SCORE.scoopClean;
      say(sortie, `Tank full off ${lake.objective.name}. Climb for the smoke.`);
      sortie.log.push({ at: Math.round(sortie.time), event: "scoop", lake: lake.objective.name });
    }
  }

  // Heat: loitering low over a live fire cooks the airframe.
  const fire = objectiveAt(sortie.world, "fire", sortie.z, sortie.x, 0);
  if (fire && sortie.alt < MISSION.heatAlt) {
    sortie.hull -= MISSION.heatRate * fire.objective.intensity * dt;
    if (sortie.time % 1 < dt) say(sortie, "Thermal! The hull is cooking — climb or drop.", 1.4);
  }

  // A fire flown past untouched stays burning and breaks the chain.
  for (const objective of sortie.world.objectives) {
    if (objective.kind === "fire" && !objective.done && sortie.z > objective.z + 420) {
      objective.done = true;
      objective.result = "missed";
      sortie.combo = 0;
      say(sortie, `${objective.name} burns on behind you.`);
      sortie.log.push({ at: Math.round(sortie.time), event: "missed", fire: objective.name });
    }
    if (objective.kind === "lake" && !objective.done && sortie.z > objective.z + 420) {
      objective.done = true; // flown past; the next lake is the chance now
    }
  }
  sortie.objective = nextObjective(sortie.world, sortie.z);

  if (sortie.dropFx) { sortie.dropFx.t += dt; if (sortie.dropFx.t > 1.6) sortie.dropFx = null; }
  if (sortie.splashFx) { sortie.splashFx.t += dt; if (sortie.splashFx.t > 2.2) sortie.splashFx = null; }

  // Ground truth: lake skim, strip landing, or the valley floor.
  const strip = sortie.world.objectives[sortie.world.objectives.length - 1];
  const overStrip = Math.abs(sortie.z - strip.z) < 260 && Math.abs(sortie.x - strip.x) < 90;
  if (sortie.alt <= 2) {
    if (overStrip && sortie.speed <= MISSION.landingMaxSpeed
        && sortie.sink >= -MISSION.landingMaxSink && Math.abs(sortie.bank) < 0.35) {
      const gentle = sortie.sink >= -12 && sortie.speed <= 72;
      sortie.score += SCORE.landing + (gentle ? SCORE.gentleLanding : 0);
      finish(sortie, "landed",
        gentle ? "A feather on the strip." : "Down, rolling, home.",
        `${sortie.firesOut} of ${MISSION.fires} fires out, and the plane to fly tomorrow.`);
    } else if (lake && sortie.speed <= TANK.scoopMaxSpeed) {
      sortie.alt = 6; // hull kissing the lake is a scoop, not a crash
      sortie.sink = Math.max(sortie.sink, 0);
    } else {
      finish(sortie, "crashed", "The valley floor, hard.",
        overStrip ? "Too fast or too steep for the strip." : "Terrain always wins the argument.");
    }
  } else if (sortie.hull <= 0) {
    finish(sortie, "crashed", "The airframe gave up.",
      "Heat and ridge rock took more than she had.");
  } else if (sortie.z > strip.z + 900) {
    finish(sortie, "dry", "Past the strip, still flying.",
      "The valley ends; the debrief will ask why you never came down.");
  }
  return sortie;
}

export function objectiveBrief(sortie) {
  const objective = sortie.objective;
  if (!objective) return "";
  const dist = Math.max(0, Math.round(objective.z - sortie.z));
  if (objective.kind === "fire") {
    if (sortie.dropFx) return `Load away · ${objective.name} — watch the drift`;
    return sortie.water >= 18
      ? `DROP · ${objective.name} — ${dist} m, lead it upwind`
      : `Tank empty · ${objective.name} burns ${dist} m ahead`;
  }
  if (objective.kind === "lake") {
    return `SCOOP · ${objective.name} — ${dist} m, low and slow`;
  }
  return `LAND · ${objective.name} — ${dist} m, slow and level`;
}
