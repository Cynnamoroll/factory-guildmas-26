export type SwitchId = "a" | "b" | "c";
export type CameraPresetId = "overview" | "train" | "tree" | "cab";

export interface RouteStop {
  id: SwitchId;
  code: "A" | "B" | "C";
  name: string;
  shortName: string;
  parcel: string;
  clue: string;
  wrongHint: string;
  deliveredNote: string;
  interactiveNote: string;
  accent: string;
  buildingPos: [number, number, number];
  buildingRotY: number;
  pinPos: [number, number, number];
  dropPos: [number, number, number];
  trackPoints: Array<[number, number, number]>;
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const TIMINGS = {
  tripMs: 2800,
  arrivalMs: 1600,
  transferMs: 1050,
  deliveryMs: 3900,
} as const;

export const CONSIGNMENT_ORDER: readonly number[] = [2, 0, 1];

export const ROUTES: readonly RouteStop[] = [
  {
    id: "a",
    code: "A",
    name: "Sugarplum Bakery",
    shortName: "Bakery",
    parcel: "Warm Cinnamon Brioche Tin",
    clue: "Deliver to the gingerbread cottage beneath the peppermint awning with rising chimney smoke.",
    wrongHint: "Sugarplum Bakery expects warm pastries, not this consignment.",
    deliveredNote: "Sugarplum Bakery lanterns lit — fresh spice warms the square.",
    interactiveNote: "Sugarplum Bakery ovens flare — sweet cinnamon steam curls into the night!",
    accent: "#d95b66",
    buildingPos: [-5.85, 0.16, -0.35],
    buildingRotY: 0.62,
    pinPos: [-5.85, 3.7, -0.35],
    dropPos: [-4.45, 0.36, 0.35],
    trackPoints: [
      [0.0, 0.14, 7.25],
      [0.0, 0.14, 5.2],
      [0.0, 0.14, 2.85],
      [-0.75, 0.14, 1.85],
      [-2.35, 0.14, 1.35],
      [-3.75, 0.14, 0.72],
    ],
  },
  {
    id: "b",
    code: "B",
    name: "Clocktower Post",
    shortName: "Clocktower",
    parcel: "Sealed Brass Post Bag",
    clue: "Deliver to the tall Victorian steeple where golden clock hands tick above the village.",
    wrongHint: "Clocktower Post sorts night mail, not this parcel.",
    deliveredNote: "Clocktower Post belfry lit — midnight chimes echo across the pines.",
    interactiveNote: "Clocktower Post chimes midnight — golden bells ring out across the pines!",
    accent: "#e3b354",
    buildingPos: [3.95, 0.16, -4.45],
    buildingRotY: -0.58,
    pinPos: [3.95, 5.75, -4.45],
    dropPos: [2.85, 0.36, -3.1],
    trackPoints: [
      [0.0, 0.14, 7.25],
      [0.0, 0.14, 5.2],
      [0.0, 0.14, 2.85],
      [0.85, 0.14, 1.7],
      [2.1, 0.14, 0.25],
      [2.55, 0.14, -1.45],
      [2.35, 0.14, -2.75],
    ],
  },
  {
    id: "c",
    code: "C",
    name: "Evergreen Lodge",
    shortName: "Lodge",
    parcel: "Cedar Hearth Kindling Bundle",
    clue: "Deliver to the alpine timber lodge stacked with split logs and holiday gifts by the east curve.",
    wrongHint: "Evergreen Lodge is waiting on cedar hearth kindling first.",
    deliveredNote: "Evergreen Lodge hearth lit — glowing bay windows welcome the night.",
    interactiveNote: "Evergreen Lodge stokes the cedar fire — warm hearthlight spills onto the snow!",
    accent: "#58b892",
    buildingPos: [5.85, 0.16, 0.75],
    buildingRotY: -0.78,
    pinPos: [5.85, 3.7, 0.75],
    dropPos: [4.42, 0.36, 1.25],
    trackPoints: [
      [0.0, 0.14, 7.25],
      [0.0, 0.14, 5.2],
      [0.0, 0.14, 2.85],
      [0.9, 0.14, 2.0],
      [2.5, 0.14, 1.65],
      [3.85, 0.14, 1.28],
    ],
  },
] as const;

export const CAMERA_PRESETS: readonly CameraPreset[] = [
  {
    id: "overview",
    label: "Village Overview",
    shortLabel: "Overview",
    position: [3.21, 6.71, 17.77],
    target: [0.27, 2.18, 0.36],
  },
  {
    id: "train",
    label: "Follow Train",
    shortLabel: "Follow Train",
    position: [3.1, 2.35, 9.1],
    target: [0.0, 0.95, 5.4],
  },
  {
    id: "tree",
    label: "Grand Tree & Ornaments",
    shortLabel: "Tree & Ornaments",
    position: [-0.35, 3.18, 5.85],
    target: [0.24, 3.05, -1.35],
  },
  {
    id: "cab",
    label: "Engineer Cab Ride",
    shortLabel: "Cab Ride",
    position: [0.0, 1.72, 6.7],
    target: [0.0, 1.55, 1.5],
  },
] as const;

export function routeById(id: SwitchId): RouteStop {
  return ROUTES.find((r) => r.id === id) ?? ROUTES[0];
}

export function routeIndexById(id: SwitchId): number {
  const idx = ROUTES.findIndex((r) => r.id === id);
  return idx >= 0 ? idx : 0;
}
