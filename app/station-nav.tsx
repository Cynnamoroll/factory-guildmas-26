"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { stations } from "./stations";

export function StationNav() {
  const pathname = usePathname();

  return (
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
    </nav>
  );
}
