import type { Metadata } from "next";
import GingerbreadFinale from "./gingerbread-finale";

export const metadata: Metadata = {
  title: "Gingerbread Hearth",
  description:
    "Final Stop D on the Droid Express: step inside the snowy 3D gingerbread house hearth holding all four prior stops, a glowing Stop O glass snow globe, and four sculpted thank-you ornaments.",
};

export default function FinaleStopPage() {
  return <GingerbreadFinale />;
}
