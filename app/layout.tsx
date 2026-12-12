import type { Metadata, Viewport } from "next";
import { SceneLink } from "./components/ScenePreview";
import type { ReactNode } from "react";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { StationNav } from "./station-nav";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Droid Express: Night Shift",
    template: "%s | Droid Express: Night Shift",
  },
  description:
    "Ride the Droid Express through five Guildmas stops: ’Twas the Night Automation, Livestream, Gingerbread Village, Backlog and the Crew reveal at Gingerbread Hearth.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#06111b",
};

// The poster can be interactive before any client chunk arrives. Keep only one
// physical tap on an explicit scene object. Links and native forms own their input.
const firstSceneTap = `(() => {
  let down, tap;
  const href = location.href, w = innerWidth, h = innerHeight;
  function press(e) {
    down = e.isPrimary && e.button === 0 ? e : null;
  }
  function click(e) {
    const start = down;
    down = null;
    if (!start || !e.isTrusted || !e.detail || e.button || e.ctrlKey || e.metaKey ||
        e.altKey || e.shiftKey || Math.hypot(start.clientX-e.clientX, start.clientY-e.clientY) > 7) return;
    const target = e.target.closest('[data-scene-tap]');
    if (!target || !target.contains(start.target) || !target.closest('[data-scene-ready="false"]') ||
        e.target.closest('a,form,[role=link],:disabled')) return;
    e.stopPropagation();
    e.preventDefault();
    tap ??= { target, clientX: e.clientX, clientY: e.clientY };
  }
  addEventListener('pointerdown', press, true);
  addEventListener('click', click, true);
  window.takeSceneTap = () => {
    removeEventListener('pointerdown', press, true);
    removeEventListener('click', click, true);
    delete window.takeSceneTap;
    if (href === location.href && w === innerWidth && h === innerHeight) return tap;
  };
})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: firstSceneTap }} />
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>

        <header className="site-header">
          <div className="site-header-pill">
            <SceneLink
              scene="home"
              className="site-brand"
              href="/"
              aria-label="Droid Express: Night Shift home"
            >
              <span className="site-crest" aria-hidden="true">
                <svg viewBox="0 0 44 44" fill="none">
                  <rect
                    x="1.25"
                    y="1.25"
                    width="41.5"
                    height="41.5"
                    rx="10"
                    fill="url(#crest-bg)"
                    stroke="url(#crest-brass)"
                    strokeWidth="1.4"
                  />
                  <circle cx="22" cy="19.5" r="7.5" fill="url(#crest-glow)" />
                  <path
                    d="M13 28.5V17.5L16.2 14h11.6L31 17.5v11H13Z"
                    stroke="url(#crest-brass)"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <circle cx="22" cy="19.5" r="2.7" fill="#FFF3C4" />
                  <path
                    d="M16 25h12M16.5 28.5 13.5 33M27.5 28.5 30.5 33M14.5 31.8h15M19.5 11h5"
                    stroke="url(#crest-brass)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <defs>
                    <linearGradient id="crest-bg" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#122A2E" />
                      <stop offset="1" stopColor="#071115" />
                    </linearGradient>
                    <linearGradient id="crest-brass" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#F8DF99" />
                      <stop offset="0.52" stopColor="#D8A852" />
                      <stop offset="1" stopColor="#9C6E27" />
                    </linearGradient>
                    <radialGradient id="crest-glow" cx="22" cy="19.5" r="7.5" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#FFEFA8" stopOpacity="0.9" />
                      <stop offset="0.55" stopColor="#F5A64B" stopOpacity="0.35" />
                      <stop offset="1" stopColor="#F5A64B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                </svg>
              </span>
              <span className="site-brand-copy">Droid Express</span>
            </SceneLink>
            <StationNav />
          </div>
        </header>

        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
