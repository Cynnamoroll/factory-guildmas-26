"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentProps, useLayoutEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import type { StationId } from "../stations";

type Scene = "home" | StationId;
// Widths at a 1000px height. Inclusive square limits match the cameras' portrait tests.
type FrameLimits = { tablet: number; square?: string; compact: number };
const limits: Record<Scene, FrameLimits> = {
  home: { tablet: 790, square: "(aspect-ratio < 105/100)", compact: 1260 },
  d: { tablet: 720, square: "(max-aspect-ratio: 87/100)", compact: 1210 },
  r: { tablet: 720, square: "(max-aspect-ratio: 108/100)", compact: 1585 },
  o: { tablet: 720, square: "(max-aspect-ratio: 116/100)", compact: 1490 },
  i: { tablet: 720, square: "(aspect-ratio < 104/100)", compact: 1430 },
  finale: { tablet: 1050, compact: 1600 },
};

function variants(scene: Scene) {
  const { tablet, square, compact } = limits[scene];
  // Both picture and intent select the first matching media query.
  return [
    { size: "portrait", media: "(aspect-ratio < 52/100)" },
    { size: "phone", media: "(aspect-ratio < 615/1000)" },
    { size: "tablet", media: `(aspect-ratio < ${tablet}/1000)` },
    ...(square ? [{ size: "square" as const, media: square }] : []),
    { size: "compact", media: `(aspect-ratio < ${compact}/1000)` },
    { size: "landscape", media: "(min-aspect-ratio: 19/10)" },
    { size: "hd", media: "(min-aspect-ratio: 168/100)" },
  ] as const;
}

function poster(scene: Scene, size: ReturnType<typeof variants>[number]["size"] | "wide") {
  return `/previews/${scene}-${size}.webp`;
}

type PreviewProps = { scene: Scene; ready: boolean; failed?: boolean };

type SceneTap = { target: HTMLElement; clientX: number; clientY: number };

function replaySceneTap(section?: HTMLElement | null) {
  const tap = (window as Window & { takeSceneTap?: () => SceneTap | undefined }).takeSceneTap?.();
  if (!tap || !section?.contains(tap.target) || !section.isConnected) return;
  const { target, clientX, clientY } = tap;
  if (!target.hasAttribute("data-scene-tap") || target.closest("a,form,[role=link],:disabled")) return;
  const options = { bubbles: true, clientX, clientY, button: 0, isPrimary: true, pointerId: 1 };
  if (target.dataset.sceneTap === "pointer") {
    target.dispatchEvent(new PointerEvent("pointerdown", options));
    target.dispatchEvent(new PointerEvent("pointerup", options));
  } else {
    target.dispatchEvent(new MouseEvent("click", options));
  }
}

export default function ScenePreview({ scene, ready, failed }: PreviewProps) {
  const image = useRef<HTMLImageElement>(null);
  const [removed, setRemoved] = useState(false);

  useLayoutEffect(() => {
    replaySceneTap(!ready && !failed ? image.current?.closest("section") : null);
  }, [ready, failed]);

  useLayoutEffect(() => {
    const img = image.current;
    if (!img) return;
    const capture = process.env.NODE_ENV === "development" &&
      new URLSearchParams(window.location.search).get("capture") === "1";
    if (capture || (img.complete && !img.naturalWidth)) {
      setRemoved(true);
      return;
    }
    if (!ready) return;
    // Never cover a usable scene with a poster that finished downloading late.
    if (!img.complete || matchMedia("(prefers-reduced-motion: reduce)").matches || !img.animate) {
      setRemoved(true);
      return;
    }
    const fade = img.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 160, easing: "ease-out", fill: "forwards",
    });
    fade.onfinish = () => setRemoved(true);
    return () => {
      fade.onfinish = null;
      fade.cancel();
    };
  }, [ready, failed]);

  if (failed || removed) return null;
  return (
    <picture className="scene-preview" data-scene-preview={scene} data-ready={ready} aria-hidden="true">
      {variants(scene).map(({ size, media }) => (
        <source key={size} media={media} srcSet={poster(scene, size)} />
      ))}
      <img
        ref={image}
        src={poster(scene, "wide")}
        alt=""
        fetchPriority="high"
        loading="eager"
        onError={() => setRemoved(true)}
      />
    </picture>
  );
}

// All five stops are visible together. Warm only the route the visitor is aiming for.
export function SceneLink({ scene, href, ...props }: ComponentProps<typeof Link> & {
  scene: Scene;
  href: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  function warm() {
    if (pathname === href) return;
    const size = variants(scene).find(({ media }) => matchMedia(media).matches)?.size ?? "wide";
    preload(poster(scene, size), { as: "image", fetchPriority: "high" });
    router.prefetch(href);
  }
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onFocus={warm}
      onPointerEnter={warm}
      onTouchStart={warm}
    />
  );
}
