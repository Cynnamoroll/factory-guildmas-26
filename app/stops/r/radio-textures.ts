import * as THREE from "three";

export const RADIO_IMAGES = {
  alps: "/radio/alps.webp",
  walnut: "/radio/walnut.webp",
  jacquard: "/radio/jacquard.webp",
  spruce: "/radio/spruce.webp",
  sprig: "/radio/sprig.webp",
};

export type RadioTextures = Record<keyof typeof RADIO_IMAGES, THREE.Texture>;

export function prepareTextures() {
  const maps = {} as RadioTextures;
  const names = Object.keys(RADIO_IMAGES) as (keyof RadioTextures)[];
  const decoded = Promise.all(
    names.map(async (name) => {
      // Match the CSS background and preload fetch mode so the Alps are fetched only once.
      const image = new Image();
      image.src = RADIO_IMAGES[name];
      const map = new THREE.Texture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      maps[name] = map;
      await image.decode();
      map.needsUpdate = true;
    }),
  );
  return { maps, decoded };
}
