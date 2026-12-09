"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LOCKED_FINAL_STOP, stations } from "./stations";

export function StationNav() {
  const pathname = usePathname();
  const [lockedOpen, setLockedOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const dismissLockedPopup = () => {
    setLockedOpen(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const openLockedPopup = () => {
    setLockedOpen(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setLockedOpen(false);
      timerRef.current = null;
    }, 5500);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!lockedOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissLockedPopup();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lockedOpen]);

  useEffect(() => {
    dismissLockedPopup();
  }, [pathname]);

  return (
    <>
      <nav className="site-nav" aria-label="Night Shift stations">
        {stations.map(({ code, href, name, shortName }) => {
          const active = pathname === href || pathname?.startsWith(`${href}/`);
          return (
            <Link
              key={code}
              href={href}
              aria-label={`Stop ${code}: ${name}`}
              aria-current={active ? "page" : undefined}
              title={`Stop ${code} — ${name}`}
              className="site-nav-link"
            >
              <span className="site-nav-code">{code}</span>
              <span className="site-nav-name">{shortName}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={openLockedPopup}
          aria-label={`Stop ${LOCKED_FINAL_STOP.code}: ${LOCKED_FINAL_STOP.shortName} — locked until December 10th`}
          aria-expanded={lockedOpen}
          title={`Stop ${LOCKED_FINAL_STOP.code} — Wait until December 10th`}
          className="site-nav-link site-nav-link-locked"
        >
          <span className="site-nav-code site-nav-code-locked">
            {LOCKED_FINAL_STOP.code}
          </span>
          <span className="site-nav-name">{LOCKED_FINAL_STOP.shortName}</span>
        </button>
      </nav>

      {lockedOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="locked-stop-toast" role="status" aria-live="polite">
            <span className="locked-stop-eyelet" aria-hidden="true" />
            <div className="locked-stop-copy">
              <span className="locked-stop-kicker">
                {LOCKED_FINAL_STOP.kicker}
              </span>
              <strong className="locked-stop-title">
                {LOCKED_FINAL_STOP.toastTitle}
              </strong>
              <span className="locked-stop-note">
                {LOCKED_FINAL_STOP.toastNote}
              </span>
            </div>
            <button
              type="button"
              className="locked-stop-close"
              onClick={dismissLockedPopup}
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>,
          document.body
        )}
    </>
  );
}
