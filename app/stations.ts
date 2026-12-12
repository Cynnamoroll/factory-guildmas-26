export const stations = [
  {
    id: "d",
    theme: "’Twas the Night · Automation",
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
    id: "r",
    theme: "Livestream",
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
    id: "o",
    theme: "Gingerbread Village",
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
    id: "i",
    theme: "Backlog",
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
  {
    id: "finale",
    theme: "Crew reveal",
    code: "D",
    href: "/stops/finale",
    name: "Gingerbread Hearth",
    shortName: "Crew reveal",
    line: "Day 5 gingerbread house",
    action: "Step inside the gingerbread house",
    statusLabel: "Day 5 Crew reveal · Cozy 3D gingerbread house",
    description:
      "Click the front door of the snowy 3D gingerbread house to step inside and revisit all four prior stops, including Stop O’s snow globe.",
  },
] as const;

export type Station = (typeof stations)[number];
export type StationId = Station["id"];
export type StationCode = Station["code"];
export type StationHref = Station["href"];
