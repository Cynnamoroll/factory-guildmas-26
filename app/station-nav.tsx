"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { stations } from "./stations";

export function StationNav() {
  const pathname = usePathname();

  return (
    <nav className="site-nav" aria-label="Night Shift stations">
      {stations.map(({ code, href, name, theme }) => {
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-label={`Stop ${code}: ${name}, ${theme}`}
            aria-current={active ? "page" : undefined}
            className="site-nav-link"
          >
            <span className="site-nav-code">{code}</span>
            <span className="site-nav-name">{theme}</span>
          </Link>
        );
      })}
    </nav>
  );
}
