import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { deletePhoto, photoProblem, photosOn, photoUrl, sign, uploadPhoto } from "./cloudinary.ts";

const PNG = Buffer.from("89504e470d0a1a0a0000000d", "hex");
const WEBP = Buffer.from("RIFF\0\0\0\0WEBP");

test("signature matches the example in Cloudinary's docs", () => {
  assert.equal(
    sign({ timestamp: "1315060510", public_id: "sample_image", eager: "w_400,h_300,c_pad|w_260,h_200,c_crop" }, "abcd"),
    "bfd09f95f331f558cbd1320e67aa8d488770583e",
  );
});

test("only real JPG, PNG and WebP files up to 2 MB pass, whatever the name says", async () => {
  const check = (bytes, type = "image/png") => photoProblem(new File([bytes], "photo.png", { type }));
  for (const ok of [PNG, WEBP, Buffer.from("ffd8ffe000104a4649460001", "hex")]) assert.equal(await check(ok), null);
  for (const bad of ["<script>alert(1)</script>", "<svg onload='alert(1)'/>", "GIF89a......", "#!/bin/sh\nrm", "RIFF....WAVE", "x"]) assert.match(await check(bad), /only JPG/);
  assert.equal(await check(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 - PNG.length)])), null);
  assert.match(await check(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 - PNG.length + 1)])), /2 MB/);
});

test("off without CLOUDINARY_URL", () => {
  delete process.env.CLOUDINARY_URL;
  assert.equal(photosOn(), false);
  assert.equal(photoUrl("a"), null);
});

test("upload is signed, never sends the secret, and reports failures", async (t) => {
  process.env.CLOUDINARY_URL = "cloudinary://key1:s3cret@mycloud";
  let sent, ok = true;
  t.mock.method(globalThis, "fetch", async (url, init) => { sent = { url, body: init.body }; return new Response("{}", { status: ok ? 200 : 401 }); });
  const id = await uploadPhoto(new File([PNG], "a.png", { type: "image/png" }));
  assert.equal(sent.url, "https://api.cloudinary.com/v1_1/mycloud/image/upload");
  const { file, api_key, signature, ...params } = Object.fromEntries(sent.body);
  assert.equal(signature, sign(params, "s3cret"));
  assert.equal(params.public_id, id);
  assert.equal(params.format, "webp");
  assert.ok(file && api_key === "key1" && !Object.values(params).includes("s3cret"));
  assert.match(photoUrl(id), /^https:\/\/res\.cloudinary\.com\/mycloud\/image\/upload\/.+\/sports-draw\//);
  ok = false;
  await assert.rejects(deletePhoto(id), /401/);
});

test("development without a key keeps photos on this computer; production ignores them", async () => {
  delete process.env.CLOUDINARY_URL;
  process.env.NODE_ENV = "development";
  assert.equal(photosOn(), true);
  await assert.rejects(uploadPhoto(new File(["<svg/>"], "a.svg", { type: "image/svg+xml" })), /only JPG/);
  const id = await uploadPhoto(new File([WEBP], "a.webp", { type: "image/webp" }));
  assert.equal(photoUrl(id), `/${id}`);
  assert.ok(existsSync(`public/${id}`));
  process.env.NODE_ENV = "production";
  assert.equal(photosOn(), false);
  assert.equal(photoUrl(id), null);
  await deletePhoto(id);
  assert.ok(existsSync(`public/${id}`));
  process.env.NODE_ENV = "development";
  await deletePhoto(id);
  assert.ok(!existsSync(`public/${id}`));
});
