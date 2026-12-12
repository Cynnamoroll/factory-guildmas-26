export type LandmarkKind = "siding" | "pines" | "lodge" | "viaduct" | "terminus";
export type CarolId =
  | "silent-night"
  | "o-christmas-tree"
  | "jingle-bells"
  | "deck-the-halls"
  | "we-wish-you";

export interface RadioChannel {
  id: string;
  frequency: number;
  freqLabel: string;
  shortLabel: string;
  callsign: string;
  name: string;
  milepost: string;
  signal: string;
  carolId: CarolId;
  carolTitle: string;
  carolCredit: string;
  strength: number; // 1..6
  clarity: number; // 0..1
  landmark: LandmarkKind;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  auroraPrimary: string;
  auroraSecondary: string;
  mountainFar: string;
  mountainMid: string;
  snowTint: string;
  cabinGlow: string;
  snowSpeed: number;
  windAngle: number;
  trainSpeed: number;
  chimeNotes: number[];
}

export const CHANNELS: readonly RadioChannel[] = [
  {
    id: "timberline",
    frequency: 88.5,
    freqLabel: "88.5",
    shortLabel: "Timberline",
    callsign: "DX-88",
    name: "Timberline Siding",
    milepost: "MP 14.2",
    signal: "Fresh powder along the timberline switch. The brass siding lantern holds steady through the drift.",
    carolId: "silent-night",
    carolTitle: "Silent Night",
    carolCredit: "Public Domain · 1818",
    strength: 3,
    clarity: 0.72,
    landmark: "siding",
    skyTop: "#061020",
    skyMid: "#132948",
    skyHorizon: "#2d4c6b",
    auroraPrimary: "#6cd9e8",
    auroraSecondary: "#8ab4f8",
    mountainFar: "#1a3050",
    mountainMid: "#112238",
    snowTint: "#dcebf7",
    cabinGlow: "#ffbe6b",
    snowSpeed: 0.75,
    windAngle: -0.28,
    trainSpeed: 0.62,
    chimeNotes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: "evergreen",
    frequency: 93.1,
    freqLabel: "93.1",
    shortLabel: "Evergreen",
    callsign: "DX-93",
    name: "Evergreen Pass",
    milepost: "MP 28.6",
    signal: "Aurora ribbons over the spruce ridge. Three trail lanterns mark the grade climbing past the pines.",
    carolId: "o-christmas-tree",
    carolTitle: "O Christmas Tree",
    carolCredit: "Public Domain · 1824",
    strength: 5,
    clarity: 0.88,
    landmark: "pines",
    skyTop: "#041418",
    skyMid: "#0d2e33",
    skyHorizon: "#1e504c",
    auroraPrimary: "#4fe6be",
    auroraSecondary: "#95f5ca",
    mountainFar: "#14373a",
    mountainMid: "#0b2427",
    snowTint: "#d5f0ea",
    cabinGlow: "#ffca6e",
    snowSpeed: 1.0,
    windAngle: -0.4,
    trainSpeed: 0.9,
    chimeNotes: [440.0, 523.25, 659.25, 880.0],
  },
  {
    id: "nightshift",
    frequency: 98.7,
    freqLabel: "98.7",
    shortLabel: "Night Shift",
    callsign: "DX-98",
    name: "Night Shift Relay",
    milepost: "MP 41.0",
    signal: "Clear winter carrier across the valley. The ridge-keeper’s lodge is lit, and fresh cocoa is pouring in Car 03.",
    carolId: "jingle-bells",
    carolTitle: "Jingle Bells",
    carolCredit: "Public Domain · 1857",
    strength: 6,
    clarity: 0.96,
    landmark: "lodge",
    skyTop: "#060e1d",
    skyMid: "#10233c",
    skyHorizon: "#384b68",
    auroraPrimary: "#4ec7b4",
    auroraSecondary: "#f2ba68",
    mountainFar: "#1a2d45",
    mountainMid: "#101e30",
    snowTint: "#e7eef5",
    cabinGlow: "#ffab4d",
    snowSpeed: 1.15,
    windAngle: -0.48,
    trainSpeed: 1.05,
    chimeNotes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    id: "viaduct",
    frequency: 103.3,
    freqLabel: "103.3",
    shortLabel: "Viaduct",
    callsign: "DX-03",
    name: "High Viaduct",
    milepost: "MP 56.8",
    signal: "Wind off the gorge. A northbound headlamp sweeps across the stone arches high above the frozen river.",
    carolId: "deck-the-halls",
    carolTitle: "Deck the Halls",
    carolCredit: "Public Domain · 1862",
    strength: 5,
    clarity: 0.85,
    landmark: "viaduct",
    skyTop: "#0e0e25",
    skyMid: "#281e42",
    skyHorizon: "#6d4054",
    auroraPrimary: "#e38494",
    auroraSecondary: "#f7b668",
    mountainFar: "#2a2442",
    mountainMid: "#19172e",
    snowTint: "#f2e4e8",
    cabinGlow: "#ffc16e",
    snowSpeed: 1.55,
    windAngle: -0.68,
    trainSpeed: 1.38,
    chimeNotes: [349.23, 440.0, 523.25, 698.46],
  },
  {
    id: "terminus",
    frequency: 107.9,
    freqLabel: "107.9",
    shortLabel: "Terminus",
    callsign: "DX-07",
    name: "Northbound Terminus",
    milepost: "MP 72.4",
    signal: "Final approach into the mountain depot. Every platform lamp and clocktower window is glowing for the midnight arrival.",
    carolId: "we-wish-you",
    carolTitle: "We Wish You a Merry Christmas",
    carolCredit: "Public Domain · Traditional",
    strength: 4,
    clarity: 0.8,
    landmark: "terminus",
    skyTop: "#080e1c",
    skyMid: "#1d263b",
    skyHorizon: "#694c3c",
    auroraPrimary: "#f5c270",
    auroraSecondary: "#70cbbd",
    mountainFar: "#252c40",
    mountainMid: "#151c2b",
    snowTint: "#f2eadf",
    cabinGlow: "#ffbd59",
    snowSpeed: 0.65,
    windAngle: -0.22,
    trainSpeed: 0.48,
    chimeNotes: [329.63, 493.88, 659.25, 783.99],
  },
];

export const DEFAULT_CHANNEL_INDEX = 2; // 98.7 MHz — Night Shift Relay
export const MIN_FREQ = 88.0;
export const MAX_FREQ = 108.0;

export const OFFICIAL_STOP_R_URL = "https://factory.com/guildmas/stops/r";
export const OFFICIAL_REPLAY_URL = "https://x.com/FactoryDevs/status/2128170906933731677";
