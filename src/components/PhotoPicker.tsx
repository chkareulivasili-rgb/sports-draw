"use client";
import { useRef, useTransition } from "react";
import { savePhoto, type PhotoKind } from "@/actions/photo";
import { errText, toast } from "./forms";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Shrinks to at most 512px, so phone photos upload fast and fit the 1 MB server-action limit. */
async function shrink(file: File) {
  if (!TYPES.includes(file.type)) throw new Error("only JPG, PNG and WebP photos are allowed");
  if (file.size > 2 * 1024 * 1024) throw new Error("the photo is larger than 2 MB");
  const img = await createImageBitmap(file).catch(() => { throw new Error("this file is not an image your browser can read. Try a JPG or PNG"); });
  const k = Math.min(1, 512 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  // High quality here: Cloudinary does the final compression (lib/cloudinary.ts).
  // WebP keeps logo transparency; browsers that cannot write it give PNG instead.
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/webp", 0.95));
  if (!blob) throw new Error("your browser could not read this image");
  return blob;
}

/** Upload, change and remove buttons for one photo. `of` names whose photo it is, for screen readers. */
export default function PhotoPicker({ kind, playerId, has, of, noun = "photo" }: {
  kind: PhotoKind; playerId?: string; has: boolean; of: string; noun?: "photo" | "logo";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const save = (file?: File) => start(async () => {
    try {
      const fd = new FormData();
      if (file) fd.set("photo", await shrink(file), "photo");
      const res = await savePhoto(kind, playerId, fd);
      if (res?.error) toast(`Couldn't save: ${res.error}.`, "err");
      else toast(file ? `New ${noun} saved` : `Removed the ${noun}`);
    } catch (e) {
      toast(`Couldn't save: ${errText(e)}.`, "err");
    }
  });
  return (
    <span className="row photo-picker no-print">
      <input
        ref={input} type="file" accept={TYPES.join()} hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) save(f); }}
      />
      <button type="button" className="secondary sm" disabled={pending} aria-busy={pending} onClick={() => input.current?.click()}>
        {pending ? "Saving…" : `${has ? "Change" : "Add"} ${noun}`}<span className="sr-only"> of {of}</span>
      </button>
      {has && (
        <button type="button" className="link-danger sm" disabled={pending} onClick={() => { if (window.confirm(`Remove the ${noun} of ${of}?`)) save(); }}>
          Remove<span className="sr-only"> {noun} of {of}</span>
        </button>
      )}
    </span>
  );
}
