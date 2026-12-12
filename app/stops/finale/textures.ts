const textures = ["pines", "walnut", "light", "biscuit", "damask", "wrap"] as const;
export type HearthImages = Record<typeof textures[number], HTMLImageElement>;

export async function loadHearthImages() {
  const images = {} as HearthImages;
  await Promise.all(textures.map(async name => {
    const image = new Image();
    image.src = `/hearth/${name}.webp`;
    await image.decode();
    images[name] = image;
  }));
  return images;
}
