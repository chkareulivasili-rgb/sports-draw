import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { buildFilter, idAt, parseInput, readInput, schemaFields, toInput } from "./admin-fields.ts";

const { Schema } = createRequire(import.meta.url)("mongoose");
const { ObjectId, Mixed } = Schema.Types;
const ID = "65f000000000000000000001", ID2 = "65f000000000000000000002";
const fields = schemaFields(new Schema({
  email: { type: String, required: true }, passwordHash: String, role: { type: String, enum: ["admin"] }, note: { type: String, default: "" },
  teamId: { type: ObjectId, ref: "Team" }, coachIds: [ObjectId], tags: [String], els: [Mixed], days: [new Schema({ day: Number })],
  date: Date, sentAt: { type: Date, default: Date.now }, seats: Number, alarms: { type: Boolean, default: true }, open: Boolean, startTime: String, tokenVersion: Number,
}, { timestamps: true }));
const f = (path) => fields.find((x) => x.path === path);
const filter = (q) => buildFilter(fields, (k) => q[k] ?? "");

test("schema types become the right controls; automatic fields are left out", () => {
  const kinds = Object.fromEntries(fields.map((x) => [x.path, x.kind]));
  assert.deepEqual(kinds, {
    email: "text", passwordHash: "secret", role: "one", note: "text", teamId: "one", coachIds: "many", tags: "list", els: "json", days: "json",
    date: "day", sentAt: "date", seats: "number", alarms: "boolean", open: "boolean", startTime: "text",
  });
  assert.equal(f("teamId").ref, "teams");
  assert.equal(toInput(f("sentAt"), f("sentAt").def), ""); // computed default
});

test("an untouched field reads back as the same text, so it is not written", () => {
  const values = { email: "a@b.c", role: "admin", teamId: ID, coachIds: [ID2, ID], tags: ["x", "y"], els: [{ a: 1 }], date: new Date(2026, 11, 28), sentAt: new Date(2026, 11, 28, 17, 5, 33), seats: 0, alarms: false, open: undefined };
  for (const [path, v] of Object.entries(values)) {
    const text = toInput(f(path), v), form = new FormData();
    if (f(path).kind === "many") text.split("\n").reverse().forEach((x) => form.append(path, x));
    else if (f(path).kind !== "boolean" || text === "on") form.set(path, text.replace(/\n/g, "\r\n"));
    assert.equal(readInput(f(path), form), text, path);
  }
  assert.equal(toInput(f("passwordHash"), "hash"), "");
});

test("text becomes database values, and bad text gives a readable error", () => {
  assert.equal(+parseInput(f("date"), "2026-12-28"), +new Date(2026, 11, 28));
  assert.equal(parseInput(f("seats"), "0"), 0);
  assert.equal(parseInput(f("note"), ""), "");
  assert.equal(parseInput(f("role"), ""), undefined);
  assert.deepEqual(parseInput(f("tags"), "a\n\n b "), ["a", "b"]);
  for (const [path, bad] of [["email", ""], ["email", "nope"], ["teamId", "123"], ["coachIds", "x"], ["els", "{}"], ["els", "[1"], ["seats", "two"], ["date", "soon"], ["startTime", "25:00"]]) {
    assert.throws(() => parseInput(f(path), bad), new RegExp(`^Error: ${f(path).label}: `), `${path} ${bad}`);
  }
});

test("filters: search text is literal, dates include the last day, secrets cannot be probed", () => {
  assert.deepEqual(filter({}), {});
  assert.equal(filter({ email: ".*" }).$and[0].email.$regex, "\\.\\*");
  assert.deepEqual(filter({ passwordHash: "x", teamId: "bad", seats: "x", "date.from": "bad" }), {});
  assert.ok(!JSON.stringify(filter({ q: "x" })).includes("passwordHash"));
  assert.deepEqual(filter({ q: ID }), { $and: [{ _id: ID }] });
  assert.deepEqual(filter({ "date.from": "2026-12-01", "date.to": "2026-12-31" }).$and[0].date, { $gte: new Date(2026, 11, 1), $lt: new Date(2027, 0, 1) });
  assert.deepEqual(filter({ "added.from": "2026-12-01" }).$and[0]._id, { $gte: idAt(new Date(2026, 11, 1)) });
  // A missing value counts as the default: on for alarms, off for open.
  assert.deepEqual(filter({ alarms: "yes", open: "yes" }).$and, [{ alarms: { $ne: false } }, { open: true }]);
  assert.deepEqual(filter({ alarms: "no", open: "no" }).$and, [{ alarms: false }, { open: { $ne: true } }]);
});
