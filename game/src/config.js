// Emberline tuning: one valley, eight fires, one strip to come home to.
// Every number the flight model and the mission share lives here, so a
// balance pass never has to go hunting through the renderer.

export const VIEW = { width: 1280, height: 720, horizon: 318 };

export const PLANE = {
  minSpeed: 34,          // knots-ish; below this the wing lets go
  stallSpeed: 42,
  cruiseSpeed: 96,
  maxSpeed: 168,
  boostSpeed: 196,
  maxAlt: 420,           // feet above the valley floor, game scale
  valleyHalf: 340,       // lateral metres before the ridge pushes back
  bankRate: 1.9,         // radians of roll per second at full stick
  maxBank: 0.92,
  climbRate: 74,         // feet per second at full pitch, cruise speed
  turnRate: 0.62,        // heading radians per second at full bank
};

export const TANK = {
  capacity: 100,         // percent of a full scoop
  scoopRate: 72,         // percent per second skimming the lake
  scoopAlt: 54,          // at or below this over water, the scoops bite
  scoopMaxSpeed: 132,    // faster than this and the scoop tears spray only
  dropCost: 100,         // one full load per drop; partial loads drop weak
};

export const MISSION = {
  fires: 8,
  firstGap: 1500,        // metres from wheels-up to the first smoke column
  gapShrink: 90,         // each later fire sits a little closer and tighter
  baseRadius: 118,       // target ring radius for fire one, metres
  radiusShrink: 7,
  lakeEvery: 1,          // a scoop lake before every fire after the first
  fuelStart: 100,
  fuelBurn: 0.58,        // percent per second at cruise throttle
  boostBurn: 1.15,
  hullStart: 100,
  heatAlt: 120,          // below this over a fire, the hull cooks
  heatRate: 7.5,         // hull percent per second in the thermal
  ridgeRate: 5.0,        // hull percent per second scraping the ridge
  landingMaxSpeed: 92,
  landingMaxSink: 26,
  parSeconds: 420,
};

export const SCORE = {
  directHit: 1200,       // dead-centre drop
  ringHit: 700,          // inside the ring
  splash: 260,           // edge of the ring, fire half-drowned
  centreBonus: 500,
  comboStep: 150,        // per unbroken chain of hits
  scoopClean: 120,       // a full tank without hull damage
  landing: 900,
  gentleLanding: 450,
  fuelPerPoint: 6,       // score per percent of fuel brought home
  hullPerPoint: 8,
};

export const WIND = {
  base: 6,               // knots of crosswind on fire one
  perFire: 2.4,          // and this much more for each fire after
  gustAmp: 9,
  gustPeriod: 7.5,       // seconds per gust cycle
};

// The eight fires have names the lookout tower would use.
export const FIRE_NAMES = [
  "Cedar Hollow", "Miller's Ridge", "Foxglove Slope", "the Old Quarry",
  "Heron Bend", "Tallow Creek", "Widow's Peak", "Emberline Summit",
];

export const LAKE_NAMES = [
  "Mirror Lake", "Coldwater Reservoir", "Heron Tarn", "the Millpond",
  "Glasswater", "Slate Pool", "Juniper Reservoir", "Lastlight Lake",
];
