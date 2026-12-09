"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, JSX } from "react";
import styles from "./BrandOrnaments.module.css";

export type OrnamentBrand = "vercel" | "factory" | "e2e" | "omarchy";

export interface BrandOrnamentProps {
  brand: OrnamentBrand;
  size?: number;
  stringHeight?: number;
  swayDelay?: number;
  showTagOnHover?: boolean;
  className?: string;
  onRing?: () => void;
}

export interface PineGarlandOrnamentsProps {
  variant?: "arch" | "valance" | "mantel" | "compact";
  className?: string;
}

export const FACTORY_STARBURST_PATH =
  "M321.997 150.712C321.401 150.568 320.844 150.299 320.363 149.925C319.883 149.551 319.491 149.08 319.215 148.544C318.938 148.008 318.783 147.42 318.76 146.821C318.738 146.22 318.848 145.624 319.084 145.07C327.226 125.716 330.819 110.23 325.021 103.747C309.666 86.5471 248.085 120.749 228.451 132.333C227.925 132.642 227.337 132.837 226.728 132.903C226.118 132.969 225.501 132.906 224.918 132.719C224.336 132.531 223.801 132.223 223.351 131.815C222.902 131.407 222.548 130.909 222.313 130.356C214.06 111.043 205.384 97.6094 196.589 97.0268C173.279 95.4688 154.491 162.187 148.991 183.932C148.844 184.515 148.57 185.06 148.188 185.528C147.805 185.998 147.323 186.381 146.775 186.651C146.227 186.921 145.626 187.072 145.012 187.094C144.399 187.116 143.788 187.009 143.221 186.778C123.406 178.825 107.545 175.316 100.914 180.98C83.305 195.978 118.315 256.126 130.175 275.304C130.492 275.816 130.692 276.391 130.76 276.987C130.829 277.582 130.765 278.186 130.573 278.755C130.381 279.325 130.065 279.847 129.647 280.286C129.228 280.725 128.718 281.07 128.15 281.298C108.384 289.359 94.6306 297.834 94.0272 306.424C92.439 329.192 160.74 347.544 183.01 352.916C183.605 353.061 184.16 353.33 184.64 353.704C185.118 354.077 185.509 354.548 185.785 355.083C186.061 355.618 186.215 356.205 186.237 356.803C186.26 357.402 186.151 357.998 185.916 358.551C177.773 377.905 174.181 393.398 179.979 399.874C195.334 417.074 256.921 382.877 276.556 371.293C277.081 370.984 277.67 370.789 278.28 370.722C278.889 370.655 279.507 370.717 280.09 370.905C280.673 371.093 281.207 371.402 281.657 371.81C282.106 372.219 282.46 372.717 282.694 373.271C290.947 392.578 299.616 406.012 308.417 406.601C331.728 408.153 350.516 341.44 356.009 319.688C356.157 319.106 356.432 318.562 356.816 318.094C357.2 317.625 357.682 317.243 358.231 316.974C358.779 316.705 359.381 316.554 359.995 316.533C360.608 316.511 361.219 316.619 361.786 316.85C381.601 324.803 397.455 328.304 404.093 322.648C421.702 307.65 386.684 247.495 374.825 228.317C374.51 227.804 374.312 227.229 374.245 226.634C374.177 226.039 374.242 225.436 374.434 224.868C374.626 224.299 374.941 223.777 375.358 223.338C375.775 222.899 376.284 222.552 376.85 222.323C396.623 214.261 410.376 205.786 410.973 197.196C412.568 174.428 344.26 156.078 321.997 150.712ZM295.254 128.885C299.734 136.73 276.646 189 259.474 225.561C259.186 226.172 258.715 226.682 258.121 227.024C257.528 227.365 256.842 227.521 256.155 227.47C255.468 227.419 254.814 227.164 254.28 226.739C253.746 226.314 253.358 225.739 253.169 225.093C246.234 201.322 238.306 173.392 229.824 149.683C229.491 148.752 229.508 147.736 229.871 146.817C230.235 145.897 230.921 145.133 231.808 144.662C252.989 133.363 289.234 118.358 295.254 128.885ZM193.746 135.355C202.589 137.807 224.103 190.714 238.424 228.426C238.664 229.056 238.699 229.742 238.527 230.393C238.354 231.044 237.983 231.627 237.461 232.065C236.939 232.503 236.292 232.775 235.608 232.844C234.923 232.913 234.234 232.775 233.632 232.45C211.501 220.453 185.694 206.159 162.529 195.253C161.622 194.823 160.901 194.093 160.493 193.192C160.085 192.292 160.018 191.279 160.303 190.335C167.12 167.736 181.865 132.069 193.746 135.355ZM126.652 210.04C134.676 205.664 188.197 228.216 225.621 244.989C226.248 245.269 226.771 245.73 227.12 246.31C227.47 246.889 227.629 247.56 227.577 248.23C227.524 248.901 227.264 249.54 226.828 250.062C226.393 250.582 225.805 250.962 225.143 251.147C200.813 257.921 172.211 265.664 147.937 273.949C146.985 274.272 145.946 274.255 145.007 273.9C144.067 273.545 143.286 272.876 142.805 272.011C131.257 251.322 115.867 215.92 126.652 210.04ZM133.275 309.188C135.779 300.551 189.952 279.537 228.562 265.548C229.207 265.315 229.91 265.28 230.576 265.448C231.243 265.617 231.84 265.98 232.288 266.49C232.736 266.999 233.015 267.631 233.085 268.299C233.155 268.968 233.015 269.641 232.682 270.23C220.392 291.846 205.758 317.053 194.592 339.672C194.156 340.561 193.409 341.269 192.486 341.668C191.563 342.068 190.525 342.134 189.557 341.853C166.42 335.235 129.905 320.792 133.275 309.188ZM209.739 374.722C205.252 366.884 228.347 314.608 245.519 278.054C245.806 277.442 246.279 276.931 246.872 276.59C247.465 276.249 248.151 276.093 248.838 276.144C249.525 276.194 250.179 276.45 250.713 276.875C251.247 277.3 251.634 277.874 251.824 278.521C258.759 302.285 266.686 330.222 275.169 353.932C275.499 354.862 275.481 355.877 275.117 356.795C274.752 357.713 274.064 358.475 273.178 358.945C252.004 370.223 215.752 385.256 209.76 374.722H209.739ZM311.247 368.252C302.397 365.807 280.883 312.894 266.562 275.182C266.322 274.55 266.285 273.862 266.458 273.21C266.63 272.559 267.003 271.974 267.526 271.536C268.049 271.097 268.697 270.826 269.382 270.758C270.068 270.69 270.759 270.83 271.361 271.157C293.485 283.154 319.299 297.455 342.457 308.362C343.366 308.789 344.089 309.519 344.497 310.42C344.905 311.321 344.971 312.335 344.683 313.28C337.872 335.912 323.128 371.544 311.247 368.252ZM378.341 293.566C370.31 297.949 316.795 275.391 279.365 258.618C278.738 258.338 278.215 257.877 277.866 257.297C277.516 256.718 277.357 256.047 277.409 255.377C277.461 254.706 277.722 254.067 278.158 253.546C278.593 253.025 279.181 252.646 279.843 252.461C304.18 245.687 332.775 237.943 357.049 229.658C358.003 229.335 359.043 229.353 359.984 229.709C360.925 230.065 361.706 230.737 362.188 231.603C373.729 252.285 389.119 287.693 378.341 293.566ZM371.718 194.419C369.207 203.063 315.041 224.077 276.431 238.066C275.784 238.3 275.08 238.335 274.413 238.167C273.746 237.999 273.148 237.635 272.698 237.124C272.249 236.613 271.972 235.98 271.903 235.31C271.833 234.641 271.975 233.966 272.311 233.377C284.594 211.768 299.228 186.554 310.394 163.935C310.833 163.048 311.58 162.343 312.502 161.945C313.425 161.546 314.462 161.481 315.429 161.76C338.566 168.413 375.081 182.815 371.718 194.419Z";

export const E2E_PIXEL_RECTS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [11, 3, 10, 2],
  [9, 6, 4, 2],
  [19, 6, 4, 2],
  [7, 9, 18, 2],
  [8, 12, 4, 2],
  [11, 15, 10, 2],
  [8, 18, 4, 2],
  [7, 21, 18, 2],
  [9, 24, 4, 2],
  [19, 24, 4, 2],
  [11, 27, 10, 2],
];

// Omarchy labyrinth-O mark, as bold blocky sage-on-charcoal rects on a 15x15
// grid (matches /usr/share/omarchy/icon.png): thick sage frame with the
// charcoal labyrinth cuts listed here.
export const OMARCHY_LABYRINTH_RECTS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [1, 1, 6, 1],
  [1, 1, 1, 6],
  [1, 8, 1, 6],
  [1, 13, 6, 1],
  [8, 1, 6, 1],
  [8, 2, 3, 1],
  [13, 1, 1, 13],
  [8, 13, 6, 1],
  [8, 14, 1, 1],
  [3, 3, 9, 9],
];

const SPARKLE_VECTORS: ReadonlyArray<readonly [number, number]> = [
  [-44, -22],
  [-32, -40],
  [0, -48],
  [34, -38],
  [46, -16],
  [38, 24],
  [0, 40],
  [-38, 24],
];

const BRAND_META: Record<
  OrnamentBrand,
  { title: string; note: string; aria: string }
> = {
  vercel: {
    title: "Vercel",
    note: "deployed for the Night Shift",
    aria: "Vercel obsidian pyramid Christmas ornament — deployed for the Night Shift",
  },
  factory: {
    title: "Factory",
    note: "built in parallel with Droid",
    aria: "Factory brushed-copper starburst Christmas ornament — built in parallel with Droid",
  },
  e2e: {
    title: "E2E (e2e.com)",
    note: "verified like a real rider",
    aria: "E2E frosted emerald glass Christmas bauble — verified like a real rider",
  },
  omarchy: {
    title: "Omarchy",
    note: "powered on Linux night & day",
    aria: "Omarchy Nordic sage enamel Christmas medallion — powered on Linux night and day",
  },
};

const r2 = (n: number) => Number(n.toFixed(2));

function BrassCrown({
  idPrefix,
  cy,
  width = 20,
}: {
  idPrefix: string;
  cy: number;
  width?: number;
}) {
  const half = width / 2;
  return (
    <g>
      <circle
        cx="50"
        cy={r2(cy - 8.5)}
        r="4.2"
        fill="none"
        stroke={`url(#${idPrefix}-brass)`}
        strokeWidth="2.1"
      />
      <path
        d={`M ${r2(50 - half + 2)} ${r2(cy - 4.5)} L ${r2(50 + half - 2)} ${r2(cy - 4.5)} L ${r2(50 + half)} ${r2(cy + 5.5)} Q 50 ${r2(cy + 8.5)} ${r2(50 - half)} ${r2(cy + 5.5)} Z`}
        fill={`url(#${idPrefix}-brass)`}
        stroke="#6B4B19"
        strokeWidth="0.9"
      />
      <path
        d={`M ${r2(50 - half + 4.5)} ${r2(cy - 4)} V ${r2(cy + 5.8)} M 47.8 ${r2(cy - 4.2)} V ${r2(cy + 6.8)} M 52.2 ${r2(cy - 4.2)} V ${r2(cy + 6.8)} M ${r2(50 + half - 4.5)} ${r2(cy - 4)} V ${r2(cy + 5.8)}`}
        stroke="#FFF0C2"
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />
      <path
        d={`M ${r2(50 - half)} ${r2(cy + 5.5)} Q 50 ${r2(cy + 9.2)} ${r2(50 + half)} ${r2(cy + 5.5)}`}
        fill="none"
        stroke="#F9DC92"
        strokeWidth="1.2"
      />
    </g>
  );
}

export function BrandOrnament({
  brand,
  size = 64,
  stringHeight = 24,
  swayDelay = 0,
  showTagOnHover = true,
  className = "",
  onRing,
}: BrandOrnamentProps): JSX.Element {
  const uid = useId().replace(/:/g, "");
  const meta = BRAND_META[brand];
  const [pinned, setPinned] = useState(false);
  const [swingCount, setSwingCount] = useState(0);
  const [swinging, setSwinging] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleActivate = () => {
    setPinned((prev) => !prev);
    setSwinging(true);
    setSwingCount((c) => c + 1);
    onRing?.();
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSwinging(false);
    }, 1500);
  };

  const cordUnits = Math.max(8, Math.round((stringHeight / size) * 100));
  const totalHeightUnits = 114 + cordUnits;
  const svgHeight = Math.round((size * totalHeightUnits) / 100);
  const bodyOffsetY = cordUnits + 12;

  return (
    <button
      type="button"
      onClick={handleActivate}
      className={`${styles.ornamentItem} ${swinging ? styles.ornamentSwinging : ""} ${pinned ? styles.ornamentPinned : ""} ${className}`.trim()}
      style={{
        width: `${size}px`,
        animationDelay: `${r2(swayDelay)}s`,
      }}
      aria-label={meta.aria}
      aria-pressed={pinned}
      title={`${meta.title} — ${meta.note} (click to swing)`}
    >
      <svg
        className={styles.ornamentSvg}
        width={size}
        height={svgHeight}
        viewBox={`0 0 100 ${totalHeightUnits}`}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-brass`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8A6021" />
            <stop offset="28%" stopColor="#F5D37E" />
            <stop offset="52%" stopColor="#D9A441" />
            <stop offset="80%" stopColor="#FBE5A4" />
            <stop offset="100%" stopColor="#7A5218" />
          </linearGradient>

          <linearGradient id={`${uid}-cord`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8C6324" />
            <stop offset="50%" stopColor="#E6BE67" />
            <stop offset="100%" stopColor="#B88732" />
          </linearGradient>

          {brand === "vercel" && (
            <>
              <linearGradient id={`${uid}-v-left`} x1="15%" y1="5%" x2="85%" y2="95%">
                <stop offset="0%" stopColor="#26313A" />
                <stop offset="35%" stopColor="#0E1419" />
                <stop offset="100%" stopColor="#050709" />
              </linearGradient>
              <linearGradient id={`${uid}-v-right`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#41505D" />
                <stop offset="30%" stopColor="#161E26" />
                <stop offset="100%" stopColor="#070A0D" />
              </linearGradient>
              <linearGradient id={`${uid}-v-silver`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#E8EFF6" />
                <stop offset="100%" stopColor="#B4C3D0" />
              </linearGradient>
              <linearGradient id={`${uid}-v-ribbon`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#C93B3B" />
                <stop offset="55%" stopColor="#9B2C2C" />
                <stop offset="100%" stopColor="#5D1616" />
              </linearGradient>
              <radialGradient id={`${uid}-v-glow`} cx="50%" cy="54%" r="42%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </>
          )}

          {brand === "factory" && (
            <>
              <linearGradient id={`${uid}-f-bezel`} x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#FFE1A3" />
                <stop offset="28%" stopColor="#F07C2E" />
                <stop offset="56%" stopColor="#F3C46B" />
                <stop offset="82%" stopColor="#B85317" />
                <stop offset="100%" stopColor="#7C340B" />
              </linearGradient>
              <radialGradient id={`${uid}-f-core`} cx="45%" cy="38%" r="62%">
                <stop offset="0%" stopColor="#2B1C14" />
                <stop offset="48%" stopColor="#121114" />
                <stop offset="100%" stopColor="#09090B" />
              </radialGradient>
              <radialGradient id={`${uid}-f-ember`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F07C2E" stopOpacity="0.45" />
                <stop offset="65%" stopColor="#F3C46B" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#F07C2E" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${uid}-f-mark`} x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#FFF2CE" />
                <stop offset="45%" stopColor="#F4BE65" />
                <stop offset="100%" stopColor="#EE7727" />
              </linearGradient>
            </>
          )}

          {brand === "e2e" && (
            <>
              <radialGradient id={`${uid}-e-glass`} cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#359E7B" />
                <stop offset="32%" stopColor="#14644B" />
                <stop offset="72%" stopColor="#0C3D2E" />
                <stop offset="100%" stopColor="#051F17" />
              </radialGradient>
              <radialGradient id={`${uid}-e-rim`} cx="68%" cy="76%" r="48%">
                <stop offset="0%" stopColor="#74E8B6" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#74E8B6" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${uid}-e-frost`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="45%" stopColor="#ECFDF5" />
                <stop offset="100%" stopColor="#74E8B6" />
              </linearGradient>
            </>
          )}

          {brand === "omarchy" && (
            <>
              <linearGradient id={`${uid}-o-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FBE5A4" />
                <stop offset="45%" stopColor="#E0B45A" />
                <stop offset="100%" stopColor="#855E1E" />
              </linearGradient>
              <linearGradient id={`${uid}-o-sage`} x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#ACE08C" />
                <stop offset="50%" stopColor="#94C973" />
                <stop offset="100%" stopColor="#6AA14D" />
              </linearGradient>
              <linearGradient id={`${uid}-o-sheen`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </>
          )}
        </defs>

        <line
          x1="50"
          y1="0"
          x2="50"
          y2={r2(bodyOffsetY - 12)}
          stroke={`url(#${uid}-cord)`}
          strokeWidth="2.1"
          strokeDasharray="3.5 1.2"
          strokeLinecap="round"
        />

        {brand === "vercel" && (
          <g transform={`translate(0, ${bodyOffsetY})`}>
            <BrassCrown idPrefix={uid} cy={2} width={18} />
            <path
              d="M50 8 C41 1 32 4 34 11 C36 15 44 13 50 10 C56 13 64 15 66 11 C68 4 59 1 50 8 Z"
              fill={`url(#${uid}-v-ribbon)`}
              stroke="#541212"
              strokeWidth="0.7"
            />
            <path
              d="M47 11 L41 21 L45 19 L49 12 M53 11 L59 21 L55 19 L51 12"
              fill={`url(#${uid}-v-ribbon)`}
            />
            <circle cx="50" cy="9.5" r="2.6" fill="#E05252" stroke="#6B1919" strokeWidth="0.6" />
            <polygon points="50,12 13,70 50,74" fill={`url(#${uid}-v-left)`} />
            <polygon points="50,12 87,70 50,74" fill={`url(#${uid}-v-right)`} />
            <polygon points="13,70 50,74 50,94" fill="#070A0D" />
            <polygon points="87,70 50,74 50,94" fill="#151D24" />
            <circle cx="50" cy="52" r="24" fill={`url(#${uid}-v-glow)`} />
            <polygon
              points="50,12 87,70 50,94 13,70"
              fill="none"
              stroke={`url(#${uid}-v-silver)`}
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <line x1="50" y1="12" x2="50" y2="94" stroke="#E5EEF5" strokeOpacity="0.22" strokeWidth="0.9" />
            <polyline points="13,70 50,74 87,70" stroke="#F4F7FA" strokeOpacity="0.28" strokeWidth="0.9" />
            <g transform="translate(33, 35) scale(1.42)">
              <path d="M12 2.5 L22 20 H2 Z" fill={`url(#${uid}-v-silver)`} />
            </g>
            <path d="M46 21 L24 58" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="50" cy="95.5" r="2.3" fill={`url(#${uid}-brass)`} />
          </g>
        )}

        {brand === "factory" && (
          <g transform={`translate(0, ${bodyOffsetY})`}>
            <BrassCrown idPrefix={uid} cy={4} width={22} />
            <circle cx="50" cy="52" r="41" fill={`url(#${uid}-f-bezel)`} stroke="#68310E" strokeWidth="1.3" />
            <circle cx="50" cy="52" r="37.2" fill="none" stroke="#FFF1CC" strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray="2.2 3.2" />
            <circle cx="50" cy="52" r="34.5" fill={`url(#${uid}-f-core)`} stroke="#F3C46B" strokeWidth="1.2" />
            <circle cx="50" cy="52" r="32" fill={`url(#${uid}-f-ember)`} />
            <g transform="translate(18, 20) scale(0.126)">
              <path d={FACTORY_STARBURST_PATH} fill={`url(#${uid}-f-mark)`} />
            </g>
            <path d="M25 38 A 29 29 0 0 1 65 24" stroke="#FFFFFF" strokeOpacity="0.36" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="31" cy="30" r="2.2" fill="#FFF7E2" fillOpacity="0.7" />
          </g>
        )}

        {brand === "e2e" && (
          <g transform={`translate(0, ${bodyOffsetY})`}>
            <BrassCrown idPrefix={uid} cy={4} width={21} />
            <circle cx="50" cy="52" r="40" fill={`url(#${uid}-e-glass)`} stroke="#2A8C6B" strokeWidth="1.2" />
            <circle cx="50" cy="52" r="39" fill={`url(#${uid}-e-rim)`} />
            <circle cx="50" cy="52" r="34.5" fill="none" stroke="#74E8B6" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="1.5 5.5" />
            <g transform="translate(24.4, 26.4) scale(1.6)">
              {E2E_PIXEL_RECTS.map(([x, y, w, h], idx) => (
                <rect key={idx} x={x} y={y} width={w} height={h} rx="0.45" fill={`url(#${uid}-e-frost)`} />
              ))}
            </g>
            <path d="M22 44 C22 29 33 19 46 18 C36 22 28 31 26 44 Z" fill="#ECFDF5" fillOpacity="0.34" />
            <ellipse cx="30" cy="28" rx="4.2" ry="2.2" transform="rotate(-32 30 28)" fill="#FFFFFF" fillOpacity="0.72" />
          </g>
        )}

        {brand === "omarchy" && (
          <g transform={`translate(0, ${bodyOffsetY})`}>
            <BrassCrown idPrefix={uid} cy={4} width={20} />
            <path d="M50 11 L33 16 M50 11 L38 7 M50 11 L67 16 M50 11 L62 7" stroke="#2C6B4B" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M42 13 L35 19 M58 13 L65 19" stroke="#3C8760" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="47.5" cy="11.5" r="2.4" fill="#C43838" />
            <circle cx="52.5" cy="11.5" r="2.4" fill="#B22A2A" />
            <circle cx="47" cy="10.8" r="0.8" fill="#FFC9C9" />
            <rect x="12" y="15" width="76" height="76" rx="14" fill={`url(#${uid}-o-gold)`} stroke="#6E4E18" strokeWidth="1.3" />
            <rect x="16.5" y="19.5" width="67" height="67" rx="10.5" fill="#121614" />
            <g transform="translate(20, 23) scale(4)">
              <rect x="0" y="0" width="15" height="15" rx="1.6" fill={`url(#${uid}-o-sage)`} />
              {OMARCHY_LABYRINTH_RECTS.map(([x, y, w, h], idx) => (
                <rect key={idx} x={x} y={y} width={w} height={h} fill="#121614" />
              ))}
            </g>
            <path d="M17 28 C17 22 22 19 29 19 L74 19 L17 64 Z" fill={`url(#${uid}-o-sheen)`} />
          </g>
        )}
      </svg>

      {/* Warm golden sparkle burst on click/tap */}
      {swingCount > 0 && swinging && (
        <span key={swingCount} className={styles.sparkleBurst} aria-hidden="true">
          {SPARKLE_VECTORS.map(([sx, sy], i) => (
            <span
              key={i}
              className={styles.sparkleMote}
              style={
                {
                  "--sx": `${sx}px`,
                  "--sy": `${sy}px`,
                  animationDelay: `${r2(i * 0.025)}s`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}

      {showTagOnHover && (
        <span className={styles.giftTag} aria-hidden="true">
          <span className={styles.giftTagTitle}>{meta.title}</span>
          <span className={styles.giftTagNote}>{meta.note}</span>
        </span>
      )}
    </button>
  );
}

interface GarlandSlot {
  brand: OrnamentBrand;
  leftPct: number;
  topPx: number;
  size: number;
  stringHeight: number;
  swayDelay: number;
}

const GARLAND_LAYOUTS: Record<
  NonNullable<PineGarlandOrnamentsProps["variant"]>,
  {
    curveY: (t: number) => number;
    slots: GarlandSlot[];
    viewBoxHeight: number;
  }
> = {
  arch: {
    viewBoxHeight: 96,
    curveY: (t) => 16 + Math.sin(t * Math.PI) * 34,
    slots: [
      { brand: "vercel", leftPct: 12, topPx: 26, size: 62, stringHeight: 22, swayDelay: 0.2 },
      { brand: "factory", leftPct: 36, topPx: 44, size: 68, stringHeight: 28, swayDelay: 1.4 },
      { brand: "e2e", leftPct: 64, topPx: 44, size: 66, stringHeight: 26, swayDelay: 2.3 },
      { brand: "omarchy", leftPct: 88, topPx: 26, size: 62, stringHeight: 20, swayDelay: 0.9 },
    ],
  },
  valance: {
    viewBoxHeight: 68,
    curveY: (t) => 18 + Math.sin(t * Math.PI * 2) * 8 + Math.sin(t * Math.PI) * 10,
    slots: [
      { brand: "vercel", leftPct: 14, topPx: 22, size: 52, stringHeight: 16, swayDelay: 0.1 },
      { brand: "factory", leftPct: 38, topPx: 26, size: 56, stringHeight: 20, swayDelay: 1.1 },
      { brand: "e2e", leftPct: 62, topPx: 22, size: 54, stringHeight: 16, swayDelay: 2.0 },
      { brand: "omarchy", leftPct: 86, topPx: 26, size: 52, stringHeight: 18, swayDelay: 0.7 },
    ],
  },
  mantel: {
    viewBoxHeight: 84,
    curveY: (t) => 14 + Math.sin(t * Math.PI) * 30,
    slots: [
      { brand: "vercel", leftPct: 16, topPx: 24, size: 56, stringHeight: 20, swayDelay: 0.4 },
      { brand: "factory", leftPct: 39, topPx: 38, size: 62, stringHeight: 24, swayDelay: 1.5 },
      { brand: "e2e", leftPct: 61, topPx: 38, size: 60, stringHeight: 22, swayDelay: 2.6 },
      { brand: "omarchy", leftPct: 84, topPx: 24, size: 56, stringHeight: 18, swayDelay: 1.0 },
    ],
  },
  compact: {
    viewBoxHeight: 58,
    curveY: (t) => 15 + Math.sin(t * Math.PI) * 14,
    slots: [
      { brand: "vercel", leftPct: 15, topPx: 18, size: 44, stringHeight: 12, swayDelay: 0.2 },
      { brand: "factory", leftPct: 38, topPx: 24, size: 48, stringHeight: 14, swayDelay: 1.2 },
      { brand: "e2e", leftPct: 62, topPx: 24, size: 46, stringHeight: 14, swayDelay: 2.1 },
      { brand: "omarchy", leftPct: 85, topPx: 18, size: 44, stringHeight: 12, swayDelay: 0.8 },
    ],
  },
};

export function PineGarlandOrnaments({
  variant = "arch",
  className = "",
}: PineGarlandOrnamentsProps): JSX.Element {
  const uid = useId().replace(/:/g, "");
  const [waveTick, setWaveTick] = useState(0);
  const [waveActive, setWaveActive] = useState(false);
  const waveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    };
  }, []);

  const triggerFairyWave = () => {
    setWaveActive(true);
    setWaveTick((t) => t + 1);
    if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    waveTimerRef.current = window.setTimeout(() => {
      setWaveActive(false);
    }, 1150);
  };

  const cfg = GARLAND_LAYOUTS[variant];
  const width = 1200;
  const h = cfg.viewBoxHeight;

  const steps = 44;
  const spinePoints: Array<{ x: number; y: number; t: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    spinePoints.push({ x: r2(t * width), y: r2(cfg.curveY(t)), t });
  }

  const spinePath = spinePoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const wirePath = spinePoints
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${r2(p.y + 7 + Math.sin(i * 0.9) * 3.5).toFixed(1)}`
    )
    .join(" ");

  const needleClusters = spinePoints.slice(1, -1).map((p, idx) => {
    const spread = 14 + (idx % 3) * 4;
    const tilt = ((idx % 5) - 2) * 9;
    return { ...p, spread, tilt, idx };
  });

  const bulbs = spinePoints.filter((_, idx) => idx > 1 && idx < steps - 1 && idx % 3 === 0);
  const berries = spinePoints.filter((_, idx) => idx > 2 && idx < steps - 2 && idx % 5 === 2);

  return (
    <div
      className={`${styles.garlandWrap} ${styles[variant]} ${waveActive ? styles.garlandWave : ""} ${className}`.trim()}
      aria-label="Interactive evergreen Christmas garland with four custom heirloom ornaments"
    >
      <svg
        className={styles.garlandSvg}
        viewBox={`0 0 ${width} ${h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`${uid}-bulbGlow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF7D6" stopOpacity="1" />
            <stop offset="32%" stopColor="#F8B952" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#F59E2D" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path d={spinePath} stroke="#0A211A" strokeWidth="22" strokeLinecap="round" fill="none" />

        {needleClusters.map((c) => (
          <g
            key={`back-${c.idx}`}
            transform={`translate(${c.x.toFixed(1)}, ${c.y.toFixed(1)}) rotate(${c.tilt})`}
          >
            <path
              d={`M -16 -2 L 0 ${-c.spread} L 16 -2 L 0 ${c.spread + 4} Z`}
              fill="#12382C"
              opacity="0.95"
            />
            <path
              d={`M -20 3 L -4 ${-c.spread + 3} M 20 3 L 4 ${-c.spread + 3} M -18 -2 L -5 ${c.spread + 5} M 18 -2 L 5 ${c.spread + 5}`}
              stroke="#194B3B"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
        ))}

        {needleClusters.map((c) => {
          const up = r2(-c.spread * 0.78);
          const dn = r2(c.spread * 0.88);
          const f1 = r2(c.spread * 0.65);
          const f2 = r2(-c.spread * 0.55);
          return (
            <g
              key={`mid-${c.idx}`}
              transform={`translate(${c.x.toFixed(1)}, ${r2(c.y + 1).toFixed(1)}) rotate(${r2(-c.tilt * 0.7)})`}
            >
              <path
                d={`M -12 0 L -2 ${up} M 12 0 L 2 ${up} M -14 2 L -4 ${dn} M 14 2 L 4 ${dn}`}
                stroke="#24634D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {c.idx % 2 === 0 && (
                <path
                  d={`M -7 1 L -1 ${f1} M 7 1 L 2 ${f2}`}
                  stroke="#85B89E"
                  strokeOpacity="0.48"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              )}
            </g>
          );
        })}

        {berries.map((b, idx) => (
          <g key={`berry-${idx}`} transform={`translate(${b.x.toFixed(1)}, ${r2(b.y + 2).toFixed(1)})`}>
            <circle cx="-3" cy="1" r="2.7" fill="#A92C33" />
            <circle cx="2.5" cy="-1.5" r="2.5" fill="#C43B41" />
            <circle cx="0" cy="3.5" r="2.3" fill="#8C2027" />
            <circle cx="2" cy="-2.2" r="0.8" fill="#FFD1D1" />
          </g>
        ))}

        <path d={wirePath} stroke="#594524" strokeWidth="1.3" fill="none" opacity="0.8" />

        {bulbs.map((b, idx) => {
          const bx = r2(b.x);
          const by = r2(b.y + 7 + Math.sin(idx * 2.1) * 3.5);
          const delay = waveActive ? r2(idx * 0.045) : r2((idx * 0.37) % 3);
          return (
            <g
              key={`bulb-${idx}-${waveTick}`}
              className={idx % 2 === 0 ? styles.fairyBulb : styles.fairyBulbAlt}
              style={{ animationDelay: `${delay}s` }}
            >
              <circle cx={bx} cy={by} r="13" fill={`url(#${uid}-bulbGlow)`} />
              <circle cx={bx} cy={by} r="3.1" fill="#FFF7D6" />
            </g>
          );
        })}
      </svg>

      <div className={styles.garlandOrnaments}>
        {cfg.slots.map((slot) => (
          <div
            key={slot.brand}
            className={styles.garlandSlot}
            style={{
              left: `${slot.leftPct}%`,
              top: `${slot.topPx}px`,
            }}
          >
            <BrandOrnament
              brand={slot.brand}
              size={slot.size}
              stringHeight={slot.stringHeight}
              swayDelay={slot.swayDelay}
              showTagOnHover
              onRing={triggerFairyWave}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
