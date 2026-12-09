import type { Metadata } from "next";
import Junction from "./junction";

export const metadata: Metadata = {
  title: "Gingerbread Junction",
  description: "Throw the switches and deliver three Christmas parcels to light the village.",
};

export default function StopOPage() {
  return <Junction />;
}
