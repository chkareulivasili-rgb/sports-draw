import { photoUrl } from "@/lib/cloudinary";

/** Round photo of a person, or an academy's logo; initials when there is none. The name is always written next to it. */
export default function Avatar({ photo, name, color, logo = false, sm = false }: {
  photo?: string | null; name: string; color?: string; logo?: boolean; sm?: boolean;
}) {
  const url = photoUrl(photo, logo);
  const cls = `avatar${logo ? " logo-img" : ""}${sm ? " sm" : ""}`;
  if (url) return <img className={`${cls} has-img`} src={url} alt="" />;
  return <span className={cls} style={{ background: color }} aria-hidden="true">{name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>;
}
