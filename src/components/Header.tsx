import Link from "next/link";
import SignOutButton from "./SignOutButton";
import { getCurrentUser } from "@/lib/auth";
import Avatar from "./Avatar";
import NavLinks from "./NavLinks";

export default async function Header() {
  const user = await getCurrentUser();
  const links = user
    ? [
        { href: "/dashboard", label: "Teams" },
        ...(user.academyId ? [{ href: "/drills", label: "Drill library" }] : []),
        { href: "/tournaments", label: "Tournaments" },
        ...(user.role === "admin" ? [{ href: "/academy", label: "Academy" }] : []),
        { href: "/account", label: "Settings" },
        ...(user.isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
      ]
    : [];

  return (
    <header className="topbar no-print">
      <Link href={user ? "/dashboard" : "/"} className="brand">
        <span className="logo" aria-hidden="true">SD</span><span>Sports Draw</span>
      </Link>
      {user ? (
        <NavLinks
          links={links}
          who={<><Avatar photo={user.photo} name={user.name} sm /> {user.name}{user.role ? ` · ${user.role}` : ""}</>}
          signOut={<SignOutButton />}
        />
      ) : (
        <div className="public-nav">
          <Link href="/sign-in" className="btn ghost sm">Sign in</Link>
          <Link href="/sign-up" className="btn sm">Sign up</Link>
        </div>
      )}
    </header>
  );
}
