import type { Metadata } from "next";
import Radio from "./radio";

export const metadata: Metadata = {
  title: "Radio Car",
  description:
    "Interactive 3D Victorian Christmas Pullman sleeper carriage with a glowing vacuum-tube shortwave radio, hanging brand ornaments, aurora alpine vista, and official Stop R replay links.",
};

export default function RadioCarPage() {
  return <Radio />;
}
