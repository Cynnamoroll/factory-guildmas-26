import type { PerspectiveCamera, Vector3 } from "three";

export function workshopSpan(aspect: number, progress = 0) {
  return aspect < 1.04
    ? Math.max(8.32, (3.83 + 0.53 * progress) / aspect)
    : Math.max(5.03 + 0.38 * progress, 7.82 / aspect);
}

export function frameCamera(camera: PerspectiveCamera, width: number, height: number) {
  const portrait = width / height < 1.04;
  camera.setViewOffset(
    width,
    height,
    portrait ? 0 : -width * 0.172,
    portrait ? -height * 0.061 : 0,
    width,
    height,
  );
}

// Record the visible crop at press time. The poster may be gone or resized by pointer-up.
export function previewFrame(canvas: HTMLCanvasElement) {
  const image = canvas
    .closest("section")
    ?.querySelector<HTMLImageElement>('picture[data-scene-preview="i"] img');
  if (!image?.naturalWidth || !image.naturalHeight) return;
  const { naturalWidth: width, naturalHeight: height } = image;
  const bounds = image.getBoundingClientRect();
  const scale = Math.max(bounds.width / width, bounds.height / height);
  if (!scale) return;
  const style = getComputedStyle(image);
  const opacity = Number(style.opacity);
  if (opacity === 0) return;
  const [x, y] = style.objectPosition.split(" ").map(parseFloat);
  return {
    opacity,
    width: width * scale,
    height: height * scale,
    left: bounds.left + ((bounds.width - width * scale) * x) / 100,
    top: bounds.top + ((bounds.height - height * scale) * y) / 100,
  };
}

export type PreviewFrame = NonNullable<ReturnType<typeof previewFrame>>;

// During the crossfade either silhouette may be the only one under the pointer.
export function fadeTarget(frame: PreviewFrame, hit: (source?: PreviewFrame) => string | null) {
  return frame.opacity >= 0.5 ? (hit(frame) ?? hit()) : (hit() ?? hit(frame));
}

export function previewCamera(camera: PerspectiveCamera, aim: Vector3, frame: PreviewFrame) {
  const lens = camera.clone();
  frameCamera(lens, frame.width, frame.height);
  const distance = workshopSpan(lens.aspect) / (2 * Math.tan((lens.fov * Math.PI) / 360));
  lens.position.sub(aim).setLength(distance).add(aim);
  lens.updateMatrixWorld();
  return lens;
}
