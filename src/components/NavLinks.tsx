"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "./Icon";

export default function NavLinks({
  links, who, signOut,
}: {
  links: { href: string; label: string }[];
  who?: React.ReactNode;
  signOut?: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (href: string) =>
    href === "/dashboard" ? path === "/dashboard" || path.startsWith("/teams") : path.startsWith(href);

  return (
    <>
      <button
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-controls="main-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? "x" : "menu"} size={22} />
      </button>
      <nav id="main-nav" className={open ? "open" : ""} aria-label="Main">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={active(l.href) ? "active" : ""} aria-current={active(l.href) ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
        {who && <span className="who">{who}</span>}
        {signOut}
      </nav>
    </>
  );
}
