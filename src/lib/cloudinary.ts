import "server-only";
import { createHash, randomUUID } from "crypto";
import { mkdir, rm, writeFile } from "fs/promises";

/** CLOUDINARY_URL as the Cloudinary console shows it: cloudinary://<api key>:<api secret>@<cloud name>. */
function config() {
  const m = process.env.CLOUDINARY_URL?.trim().match(/^cloudinary:\/\/([^:]+):([^@]+)@([^/?]+)/);
  return m && { key: m[1], secret: m[2], cloud: m[3] };
}

/** Development without CLOUDINARY_URL: photos go to public/dev-photos on this computer. Never in production. */
const DEV = "dev-photos/";
const isDev = () => process.env.NODE_ENV === "development";

/** Photo uploads are on when CLOUDINARY_URL is set, and always in development. */
export const photosOn = () => !!config() || isDev();

/** The photo format from the file's first bytes, because a file's name and declared type can lie. */
async function photoFormat(file: File) {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer()).toString("latin1");
  if (head.startsWith("\xff\xd8\xff")) return "jpg";
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  return head.startsWith("RIFF") && head.endsWith("WEBP") ? "webp" : null;
}

/** Why this file may not be uploaded, or null when it is fine. PhotoPicker checks the same before sending. */
export async function photoProblem(file: File) {
  if (file.size > 2 * 1024 * 1024) return "the photo is larger than 2 MB";
  return (await photoFormat(file)) ? null : "only JPG, PNG and WebP photos are allowed";
}

/** Cloudinary's request signature: sorted parameters plus the API secret. */
export const sign = (params: Record<string, string>, secret: string) =>
  createHash("sha1").update(Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&") + secret).digest("hex");

async function call(method: "upload" | "destroy", params: Record<string, string>, file?: File) {
  const c = config();
  if (!c) throw new Error("CLOUDINARY_URL is not set");
  const signed = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new FormData();
  for (const [k, v] of Object.entries({ ...signed, api_key: c.key, signature: sign(signed, c.secret) })) body.set(k, v);
  if (file) body.set("file", file);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/image/${method}`, { method: "POST", body, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Cloudinary ${method} failed (${res.status}): ${await res.text()}`);
}

/** Stores the image as WebP under an unguessable id and returns that id. Re-encoding also drops metadata such as GPS position and anything hidden in the file. */
export async function uploadPhoto(file: File) {
  const problem = await photoProblem(file);
  if (problem) throw new Error(problem);
  if (!config() && isDev()) {
    const devId = `${DEV}${randomUUID()}.${await photoFormat(file)}`;
    await mkdir(`public/${DEV}`, { recursive: true });
    await writeFile(`public/${devId}`, Buffer.from(await file.arrayBuffer()));
    return devId;
  }
  const id = `sports-draw/${randomUUID()}`;
  await call("upload", { public_id: id, allowed_formats: "jpg,png,webp", format: "webp", transformation: "c_limit,h_512,w_512/q_auto:best" }, file);
  return id;
}

export async function deletePhoto(id: string) {
  if (!id.startsWith(DEV)) return call("destroy", { public_id: id, invalidate: "true" });
  if (isDev()) await rm(`public/${id}`, { force: true });
}

/** Square image address: people are cropped around the face, logos are shown whole. */
export function photoUrl(id: string | null | undefined, logo = false) {
  // The live site can share the database but not the files, so it shows initials for development photos.
  if (id?.startsWith(DEV)) return isDev() ? `/${id}` : null;
  const c = config();
  return id && c ? `https://res.cloudinary.com/${c.cloud}/image/upload/${logo ? "c_fit" : "c_fill,g_face"},h_192,w_192/f_webp,q_auto/${id}` : null;
}
