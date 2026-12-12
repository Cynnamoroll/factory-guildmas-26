import type { Metadata } from "next";
import { SignalYardScene } from "./SignalYardScene";

export const metadata: Metadata = {
  title: "’Twas the Night · Midnight Dispatch",
  description:
    "Stop D on the Droid Express: an interactive full-screen 3D alpine signal tower & midnight railway yard displaying verified Factory Automation dispatch metrics for omacom/omarchy.",
};

export default function MidnightDispatchPage() {
  return <SignalYardScene />;
}
