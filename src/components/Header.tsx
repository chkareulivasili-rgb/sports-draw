import Link from "next/link";
import { signOut } from "@/actions/auth";
import { getCurrentUser } from "@/lib/auth";

export default async function Header() {
  const user = await getCurrentUser();
  return (
    <header className="topbar no-print">
      <Link href={user ? "/dashboard" : "/"} className="brand">
        <span className="logo">SD</span><span>Sports Draw</span>
      </Link>
      <nav>
        {user ? (
          <>
            <Link href="/dashboard">Dashboard</Link>
            {user.academyId && <Link href="/drills">Drill library</Link>}
            <Link href="/tournaments">Tournaments</Link>
            {user.role === "admin" && <Link href="/academy">Academy</Link>}
            <span className="who">{user.name}{user.role ? ` · ${user.role}` : ""}</span>
            <form action={signOut}><button className="secondary sm" type="submit">Sign out</button></form>
          </>
        ) : (
          <>
            <Link href="/#kids">🧒 Kids 6–16</Link>
            <Link href="/#adults">🏃 Adults 17–45</Link>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/sign-up" className="btn sm">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}
