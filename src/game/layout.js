// Hospital floor plan (metres). x → east, z → south. Wall height 3 m.
// The plan is a loop: main corridor (north) + south corridor joined by the
// west and east halls, so you can always run circles around her.
// Orange NARROW doors (0.7 m) are where her hips get stuck.

export const H = 3.0;           // wall height
export const T = 0.2;           // wall thickness
export const DOOR_H = 2.15;
export const BOUNDS = { x0: 0, z0: 0, x1: 44, z1: 27 };

export const ROOMS = [
  { id: 'wardA', name: 'Ward A', r: [0, 0, 14, 10], floor: 'vinyl' },
  { id: 'icu', name: 'ICU', r: [14, 0, 22, 10], floor: 'vinyl' },
  { id: 'supply', name: 'Supply Closet', r: [22, 0, 26, 10], floor: 'tile' },
  { id: 'lounge', name: 'Staff Lounge', r: [26, 0, 36, 10], floor: 'wood' },
  { id: 'office', name: "Head Nurse's Office", r: [36, 0, 44, 10], floor: 'carpet' },
  { id: 'corridor', name: 'Main Corridor', r: [0, 10, 44, 13], floor: 'terrazzo' },
  { id: 'reception', name: 'Reception', r: [0, 13, 14, 24], floor: 'terrazzo' },
  { id: 'westHall', name: 'West Hall', r: [14, 13, 17, 24], floor: 'terrazzo' },
  { id: 'station', name: "Nurses' Station", r: [17, 13, 27, 19], floor: 'terrazzo' },
  { id: 'pharmacy', name: 'Pharmacy', r: [27, 13, 33, 19], floor: 'tile' },
  { id: 'linen', name: 'Linen Room', r: [17, 19, 25, 24], floor: 'tile' },
  { id: 'storage', name: 'Storage', r: [25, 19, 33, 24], floor: 'tile' },
  { id: 'eastHall', name: 'East Hall', r: [33, 13, 36, 24], floor: 'terrazzo' },
  { id: 'lobby', name: 'Elevator Lobby', r: [36, 13, 44, 18], floor: 'terrazzo' },
  { id: 'equipment', name: 'Equipment Room', r: [36, 18, 44, 24], floor: 'tile' },
  { id: 'southCorridor', name: 'South Corridor', r: [0, 24, 44, 27], floor: 'terrazzo' },
];

// Wall lines: [axis, coord, from, to]. 'h' = runs along x at z=coord, 'v' = along z at x=coord.
export const WALLS = [
  ['h', 0, 0, 44], ['h', 27, 0, 44], ['v', 0, 0, 27], ['v', 44, 0, 27],
  ['h', 10, 0, 44], ['h', 13, 0, 44], ['h', 24, 0, 44], ['h', 19, 17, 33], ['h', 18, 36, 44],
  ['v', 14, 0, 10], ['v', 22, 0, 10], ['v', 26, 0, 10], ['v', 36, 0, 10],
  ['v', 14, 13, 24], ['v', 17, 13, 24], ['v', 27, 13, 19], ['v', 25, 19, 24], ['v', 33, 13, 24], ['v', 36, 13, 24],
];

// Wide openings without a door: [axis, coord, from, to]
export const OPENINGS = [
  ['h', 13, 3, 11], ['h', 13, 14, 17], ['h', 13, 18, 26], ['h', 13, 33, 36], ['h', 13, 37.5, 42.5],
  ['h', 24, 14, 17], ['h', 24, 33, 36],
];

// Doors: axis of the wall, centre, width. narrow → she gets stuck. exit → staff exit (keycard).
export const DOORS = [
  { a: 'h', x: 7, z: 10, w: 1.2, sign: 'WARD A' },
  { a: 'h', x: 18, z: 10, w: 1.2, sign: 'ICU' },
  { a: 'h', x: 24, z: 10, w: 0.7, narrow: true, sign: 'SUPPLY' },
  { a: 'h', x: 31, z: 10, w: 1.2, sign: 'STAFF LOUNGE' },
  { a: 'h', x: 40, z: 10, w: 1.2, sign: 'HEAD NURSE · KNOCK!', office: true },
  { a: 'v', x: 14, z: 2.4, w: 0.7, narrow: true },
  { a: 'v', x: 26, z: 7.95, w: 0.7, narrow: true },
  { a: 'v', x: 36, z: 2.6, w: 1.2 },
  { a: 'v', x: 44, z: 11.5, w: 1.2, exit: true },
  { a: 'h', x: 30, z: 13, w: 1.2, sign: 'PHARMACY' },
  { a: 'v', x: 17, z: 21.4, w: 0.7, narrow: true, sign: 'LINEN' },
  { a: 'v', x: 33, z: 22, w: 1.2 },
  { a: 'h', x: 6, z: 24, w: 1.2 },
  { a: 'h', x: 29, z: 24, w: 1.2, sign: 'STORAGE' },
  { a: 'h', x: 40, z: 24, w: 1.2, sign: 'EQUIPMENT' },
];

const PI = Math.PI, E = PI / 2, W = -PI / 2, S = PI; // facing helpers: 0 = faces +z (south)

// Beds in Ward A (heads against the north wall)
export const BEDS = [
  { x: 2.3, z: 1.3, patient: 'kid', pose: 'sitBed', label: 'Bed 1' },
  { x: 5.7, z: 1.3, patient: 'grandpa', pose: 'sitBed', label: 'Bed 2' },
  { x: 9.1, z: 1.3, patient: 'bob', pose: 'lieBed', label: 'Bed 3' },
  { x: 12.4, z: 1.3, patient: 'ivlady', pose: 'sitBed', label: 'Bed 4' },
  { x: 18, z: 1.3, patient: 'frank', pose: 'lieBed', label: 'ICU' },
  // empty beds: hide in them as a "fake patient"
  { x: 1.3, z: 5.2, rot: -Math.PI / 2, patient: null, label: 'Bed 5' },
  { x: 20.6, z: 1.3, patient: null, label: 'ICU 2' },
];

// Standing behind a privacy curtain: [x, z, yaw facing the curtain]
export const CURTAIN_SPOTS = [[3.45, 2.0, -Math.PI / 2], [6.85, 2.0, -Math.PI / 2], [10.2, 2.0, -Math.PI / 2], [16.0, 2.85, Math.PI]];

// Places she visits on patrol: [x, z, weight, name]
export const POIS = [
  [22, 15.3, 3, 'station'], [7, 5.5, 2, 'wardA'], [18, 5.5, 1.5, 'icu'], [28.3, 2.2, 1.5, 'vending'], [40, 1.7, 1.5, 'office'],
  [7, 20.5, 1, 'reception'], [30, 16, 1, 'pharmacy'], [29, 21.5, 1, 'storage'], [40, 15.5, 1, 'lobby'], [40, 21.5, 1, 'equipment'],
  [22, 25.5, 1, 'southCorridor'], [34.5, 11.5, 1, 'corridorEast'], [8, 11.5, 1, 'corridorWest'], [24, 6, 0.6, 'supply'], [21, 22.4, 0.6, 'linen'],
];

// Props: [builder, x, z, rotY, {y, solid, opts}]
export const PROPS = [
  // --- Ward A ---
  ['bedsideTable', 3.2, 0.55, 0], ['bedsideTable', 6.6, 0.55, 0], ['bedsideTable', 10.0, 0.55, 0], ['bedsideTable', 13.3, 0.55, 0],
  ['heartMonitor', 8.15, 0.7, 0], ['ivStand', 11.55, 1.9, 0],
  ['privacyCurtain', 4.0, 1.7, E, { solid: false }], ['privacyCurtain', 7.4, 1.7, E, { solid: false }], ['privacyCurtain', 10.75, 1.7, E, { solid: false }],
  ['callBell', 1.6, 0.11, 0, { solid: false }], ['callBell', 5.0, 0.11, 0, { solid: false }], ['callBell', 8.4, 0.11, 0, { solid: false }], ['callBell', 11.7, 0.11, 0, { solid: false }],
  ['nightWindow', 4.0, 0.11, 0, { y: 1.75, solid: false }], ['nightWindow', 7.4, 0.11, 0, { y: 1.75, solid: false }], ['nightWindow', 10.75, 0.11, 0, { y: 1.75, solid: false }],
  ['wheelchair', 1.0, 7.6, E], ['laundryCart', 12.6, 8.2, W], ['wetFloorSign', 6.2, 6.0, 0.4, { solid: false }],
  ['extinguisher', 0.12, 8.6, E, { solid: false }], ['wallClock', 3.0, 9.89, S, { y: 2.35, solid: false }], ['plant', 13.4, 9.4, 0], ['trashBin', 0.5, 9.4, 0],
  // --- ICU ---
  ['heartMonitor', 16.75, 0.7, 0], ['ivStand', 19.3, 1.0, 0], ['medCart', 21.5, 4.2, W],
  ['privacyCurtain', 16.0, 3.4, 0, { solid: false }], ['nightWindow', 15.4, 0.11, 0, { y: 1.75, solid: false }], ['nightWindow', 20.6, 0.11, 0, { y: 1.75, solid: false }],
  ['callBell', 17.3, 0.11, 0, { solid: false }], ['wheelchair', 15.0, 8.5, 0.3], ['trashBin', 21.5, 9.4, 0],
  // --- Supply closet ---
  ['shelfUnit', 22.35, 1.5, E], ['shelfUnit', 22.35, 3.0, E], ['shelfUnit', 22.35, 4.5, E], ['shelfUnit', 25.65, 1.5, W], ['shelfUnit', 25.65, 3.0, W],
 ['laundryCart', 24.0, 3.6, 0],
  // --- Staff lounge ---
  ['vendingMachine', 27.6, 0.52, 0], ['lockerBank', 33.6, 0.36, 0], ['couch', 35.45, 5.0, W], ['table', 30.8, 5.0, 0],
  
  ['chair', 30.8, 6.6, S], ['plant', 26.6, 9.4, 0], ['nightWindow', 30.8, 0.11, 0, { y: 1.75, solid: false }], ['wallClock', 33.0, 9.89, S, { y: 2.35, solid: false }],
  // --- Head Nurse's office ---
  ['desk', 40, 3.2, 0], ['officeChair', 40, 2.2, 0], ['shelfUnit', 43.65, 2.5, W], ['shelfUnit', 43.65, 6.5, W], ['plant', 37.0, 0.7, 0], ['trashBin', 42.8, 9.3, 0],
  ['nightWindow', 40, 0.11, 0, { y: 1.75, solid: false }], 
  ['drugFridge', 37.0, 9.5, S],
  // --- Main corridor ---
  ['wetFloorSign', 20.5, 11.9, 0.3, { solid: false }], ['wheelchair', 12.4, 12.45, E], ['extinguisher', 27.0, 10.12, 0, { solid: false }],
  ['wallClock', 12.0, 10.11, 0, { y: 2.35, solid: false }], ['punchClock', 42.3, 12.89, S, { solid: false }], ['plant', 43.4, 10.6, 0],
  // --- Reception ---
  ['counter', 7.0, 17.5, S], ['officeChair', 7.0, 18.6, S], ['chair', 3.0, 22.6, S], ['chair', 10.5, 22.6, S], ['chair', 13.5, 18.0, W],
  ['plant', 0.6, 13.7, 0], ['plant', 13.4, 23.4, 0], ['wheelchair', 1.0, 18.0, E], ['nightWindow', 0.11, 18.5, E, { y: 1.75, solid: false }],
  ['wallClock', 7.0, 23.89, S, { y: 2.35, solid: false }], ['trashBin', 12.0, 14.0, 0],
  // --- Nurses' station ---
  ['nurseStation', 22.0, 13.9, 0], ['officeChair', 22.0, 15.0, S], ['whiteboard', 22.0, 18.88, S, { solid: false }], ['medCart', 26.4, 17.6, W],
  ['wheelchair', 18.2, 18.0, E], ['wallClock', 19.0, 18.89, S, { y: 2.35, solid: false }],
  // --- Pharmacy ---
  ['drugFridge', 31.0, 18.6, S], ['shelfUnit', 32.65, 15.0, W], ['shelfUnit', 32.65, 16.4, W], ['medCart', 28.0, 17.2, E],
  // --- Linen room ---
  ['shelfUnit', 19.0, 23.65, S, { opts: { fill: 'linen' } }], ['shelfUnit', 20.4, 23.65, S, { opts: { fill: 'linen' } }], ['shelfUnit', 23.4, 23.65, S, { opts: { fill: 'linen' } }],
  ['laundryCart', 21.0, 21.3, 0], ['laundryCart', 23.6, 20.4, 0.4],
  // --- Storage ---
  ['shelfUnit', 26.5, 19.35, 0], ['shelfUnit', 28.0, 19.35, 0], ['shelfUnit', 31.6, 19.35, 0], ['wetFloorSign', 27.0, 22.5, 0, { solid: false }], ['wheelchair', 31.8, 22.9, 0.3],
  // --- Elevator lobby ---
  ['elevatorDoors', 43.9, 15.5, W, { solid: false }], ['chair', 40.0, 17.55, S], ['plant', 43.4, 13.7, 0], ['plant', 36.6, 17.4, 0],
  // --- Equipment room ---
  ['lockerBank', 40.0, 18.36, 0], ['wheelchair', 37.2, 20.0, E], ['wheelchair', 37.2, 21.3, E], ['heartMonitor', 43.3, 22.0, W], ['ivStand', 42.0, 19.6, 0], ['laundryCart', 42.6, 23.2, S],
  // --- South corridor ---
  ['plant', 0.6, 26.4, 0], ['wetFloorSign', 30.5, 25.6, 1.0, { solid: false }], ['trashBin', 10.0, 26.6, 0],
  ['nightWindow', 4, 26.89, S, { y: 1.75, solid: false }], ['nightWindow', 12, 26.89, S, { y: 1.75, solid: false }], ['nightWindow', 20, 26.89, S, { y: 1.75, solid: false }],
  ['nightWindow', 28, 26.89, S, { y: 1.75, solid: false }], ['nightWindow', 36, 26.89, S, { y: 1.75, solid: false }],
  ['extinguisher', 43.88, 25.5, W, { solid: false }],
];

// Handrails along corridor walls: [x0, x1, z, facing]
export const RAILS = [
  ['h', 0.3, 6.0, 10.1, 0], ['h', 8.2, 17.0, 10.1, 0], ['h', 32.2, 39.0, 10.1, 0], ['h', 0.3, 2.6, 12.9, S], ['h', 27.2, 29.0, 12.9, S],
  ['h', 0.5, 5.0, 24.1, 0], ['h', 7.0, 13.8, 24.1, 0], ['h', 0.5, 43.5, 26.9, S],
];

export const SPAWN = { x: 30.8, z: 8.0, yaw: Math.PI }; // staff lounge, facing the corridor door (yaw 0 = looking north / -z)
export const NURSE_START = { x: 40, z: 6.5 };
export const FLICKER = [[25, 11.5], [9.5, 25.5], [3.9, 5.5]];

// ---------------------------------------------------------------- Phase 4
// Item spawn points: [x, z, y, rotY]. Each run picks from these at random.
export const ITEM_SPAWNS = {
  keycard: { count: 1, at: [[26.0, 22.0, 0, 0.7], [17.4, 4.6, 0, 0.3], [40.2, 17.5, 0.47, 0.2], [6.2, 17.5, 1.1, 1.0], [11.0, 22.6, 0.47, 0], [21.2, 23.0, 0, 2.0], [42.4, 7.0, 0, 0.5]] },
  syringe: { count: 1, at: [[26.4, 17.6, 1.03, 0], [28.0, 17.2, 1.03, 1.2], [21.5, 4.2, 1.03, 0.4], [24.6, 8.8, 0, 0.9], [41.2, 21.2, 0, 2.2]] },
  donut: { count: 2, at: [[31.1, 4.9, 0.76, 0], [40.5, 3.0, 0.775, 0], [8.0, 17.4, 1.1, 0], [29.9, 5.2, 0.76, 0]] },
  coffee: { count: 2, at: [[30.5, 5.0, 0.76, 0], [6.0, 17.3, 1.1, 0], [39.6, 3.4, 0.775, 0], [22.0, 18.4, 0, 0]] },
  mop: { count: 2, at: [[24.0, 6.0, 0, 0.6], [30.0, 21.6, 0, 1.2], [42.0, 23.0, 0, 2.6]] },
  pills: { count: 1, at: [[28.0, 17.2, 1.03, 0], [26.4, 17.6, 1.03, 0], [29.5, 14.2, 0, 0]] },
  bedpan: { count: 1, at: [[24.9, 8.7, 0, 0.5], [22.9, 21.9, 0, 1.0], [38.6, 22.6, 0, 0]] },
  ivBag: { count: 1, at: [[31.8, 14.0, 0, 0.3], [42.4, 20.4, 0, 1.2], [28.8, 22.9, 0, 0.4]] },
  defib: { count: 1, at: [[21.5, 4.2, 1.03, -Math.PI / 2], [43.0, 23.0, 0, 0], [37.2, 22.6, 0, 1.6]] },
};
// Patients' tasks (bed positions come from BEDS by patient id)
export const TASKS = [
  { id: 'kid', patient: 'kid', title: 'Calm the screaming kid', short: 'Bed 1 · calm the kid', need: null },
  { id: 'grandpa', patient: 'grandpa', title: 'Give Grandpa his pills', short: 'Bed 2 · Grandpa\u2019s pills', need: 'pills' },
  { id: 'bob', patient: 'bob', title: 'Swap Bob\u2019s bedpan', short: 'Bed 3 · Bob\u2019s bedpan', need: 'bedpan' },
  { id: 'ivlady', patient: 'ivlady', title: 'Hang the IV Lady\u2019s new bag', short: 'Bed 4 · new IV bag', need: 'ivBag' },
  { id: 'frank', patient: 'frank', title: 'Shock Flatline Frank', short: 'ICU · defib Frank', need: 'defib' },
];
export const PUNCH_CLOCK = { x: 42.3, z: 12.4 };
export const DRUG_FRIDGE = { x: 31.0, z: 18.0 };
export const WET_SIGNS = [[6.2, 6.0], [20.5, 11.9], [27.0, 22.5], [30.5, 25.6]];
