import type { Metadata } from "next";
import Radio from "./radio";

export const metadata: Metadata = {
  title: "Radio Car",
  description:
    "Watch the Factory Guildmas livestream replay for Stop R, or tune the Radio Car’s walnut receiver to five Christmas carols as the snowy Alps glide by.",
};

export default function RadioCarPage() {
  return <Radio />;
}
