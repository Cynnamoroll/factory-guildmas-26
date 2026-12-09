export const stations = [
  {
    code: "D",
    href: "/stops/d",
    name: "Midnight Dispatch",
    shortName: "Dispatch",
    line: "Dispatch office",
    action: "Inspect dispatch proof",
    statusLabel: "Verified Omarchy run · 214 PRs",
    description:
      "Read the conductor’s verified Omarchy Automation ledger: 214 merged PRs in 7 days and 1,699 stale issues triaged on the night shift.",
  },
  {
    code: "R",
    href: "/stops/r",
    name: "Radio Car",
    shortName: "Radio",
    line: "Signal cabin",
    action: "Enter the radio car",
    statusLabel: "Festive vignette · @FactoryDevs replay",
    description:
      "Tune the shortwave dial (muted until you click) beside the official @FactoryDevs livestream replay and signed-in entry guide.",
  },
  {
    code: "O",
    href: "/stops/o",
    name: "Gingerbread Junction",
    shortName: "Village",
    line: "3D village switchyard",
    action: "Play 3D Gingerbread Junction",
    statusLabel: "Playable Three.js 3D showcase",
    description:
      "Command the snowy 3D gingerbread railway: route the festive train, deliver parcels, and illuminate the alpine Christmas square.",
  },
  {
    code: "I",
    href: "/stops/i",
    name: "Last Parcel",
    shortName: "Freight",
    line: "Workshop & freight bay",
    action: "Tour the freight workshop",
    statusLabel: "Local #16481 prototype · Upstream pending",
    description:
      "Step inside the 3D Christmas freight workshop to inspect the locally verified Omarchy #16481 model-usage patch preview.",
  },
] as const;

export type StationCode = (typeof stations)[number]["code"];

export const LOCKED_FINAL_STOP = {
  code: "D",
  name: "Final Stop",
  shortName: "Finale",
  shortMeta: "Wait until Dec 10",
  kicker: "STOP D · NOT YET OPEN",
  toastTitle: "Final D Stop — Wait Until December 10th",
  toastNote:
    "The final Guildmas challenge is not out yet. Wait until December 10th to board the last D stop.",
} as const;
