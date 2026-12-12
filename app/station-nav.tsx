"use client";

import { SceneLink } from "./components/ScenePreview";
import { usePathname } from "next/navigation";
import { stations } from "./stations";

export function StationNav() {
  const pathname = usePathname();

  return (
    <nav className="site-nav" aria-label="Night Shift stations">
      {stations.map(({ id, code, href, name, theme }) => {
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <SceneLink
            scene={id}
            key={href}
            href={href}
            aria-label={`Stop ${code}: ${name}, ${theme}`}
            aria-current={active ? "page" : undefined}
            className="site-nav-link"
          >
            <span className="site-nav-code">{code}</span>
            <span className="site-nav-name">{theme}</span>
          </SceneLink>
        );
      })}
    </nav>
  );
}
