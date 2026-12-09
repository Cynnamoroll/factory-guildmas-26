import type { Metadata } from "next";
import ParcelPreview from "./parcel-preview";

export const metadata: Metadata = {
  title: "Last Parcel",
  description:
    "Stop I on the Droid Express: full-screen interactive 3D Christmas Freight Workshop and honest local engineering manifest for Omarchy #16481.",
};

export default function StopIPage() {
  return <ParcelPreview />;
}
