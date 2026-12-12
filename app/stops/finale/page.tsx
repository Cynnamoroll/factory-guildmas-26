import type { Metadata } from "next";
import GingerbreadFinale from "./gingerbread-finale";

export const metadata: Metadata = {
  title: "Gingerbread Hearth",
  description:
    "Open the gingerbread house and meet the Droid Express cookie crew. Four working keepsakes from the railway wait by the fire.",
};

export default function FinaleStopPage() {
  return <GingerbreadFinale />;
}
