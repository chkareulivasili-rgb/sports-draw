import mongoose, { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const { ObjectId, Mixed } = Schema.Types;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
    locale: { type: String, default: "en" },
    tokenVersion: { type: Number, default: 0 },
    // Set when the user opens the confirmation link. Invites (player, parent, coach) only link to confirmed emails.
    emailVerifiedAt: Date,
    // Sport keys from lib/sports.ts chosen at sign-up; the app shows only these sports. Empty = all.
    sports: { type: [String], default: [] },
    verifySentAt: Date,
    // Email alarms before games (4 h) and practices (2 h). Push alarms are on per device (PushSub).
    emailAlarms: { type: Boolean, default: true },
    // Secret for the personal calendar feed (/cal/<token>); new token = old calendar links stop working.
    calToken: { type: String, index: true, sparse: true },
    googleId: String,
    // System admin: opens /admin with every collection. Not the academy role in Membership.
    role: { type: String, enum: ["admin"] },
    photo: String, // Cloudinary public id (lib/cloudinary.ts), like Academy.photo and Player.photo
    photoUploads: { type: [Date], default: undefined }, // latest upload times, for the limit in actions/photo.ts
  },
  { timestamps: true },
);

const academySchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    createdBy: { type: ObjectId, ref: "User" },
    pendingCoachEmails: { type: [String], default: [] },
    photo: String, // logo
  },
  { timestamps: true },
);

const membershipSchema = new Schema({
  userId: { type: ObjectId, ref: "User", required: true, unique: true },
  academyId: { type: ObjectId, ref: "Academy", required: true },
  role: { type: String, enum: ["admin", "coach"], required: true },
});

const teamSchema = new Schema(
  {
    academyId: { type: ObjectId, ref: "Academy", required: true },
    name: { type: String, required: true },
    sport: { type: String, default: "Football" },
    season: { type: String, default: "" },
    color: { type: String, default: "#3b5bdb" },
    coachIds: { type: [ObjectId], default: [] },
    shareToken: String,
  },
  { timestamps: true },
);

const playerSchema = new Schema({
  academyId: { type: ObjectId, ref: "Academy", required: true },
  teamIds: { type: [ObjectId], default: [] },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  birthDate: { type: Date, required: true },
  email: { type: String, lowercase: true, trim: true },
  parentEmails: { type: [String], default: [] },
  userId: { type: ObjectId, ref: "User" },
  parentUserIds: { type: [ObjectId], default: [] },
  photo: String,
});

const blockSchema = new Schema(
  {
    phase: { type: String, enum: ["warmup", "main", "cooldown"], default: "main" },
    drillId: { type: ObjectId, ref: "Drill" },
    title: { type: String, default: "" },
    durationMin: { type: Number, default: 10 },
    notes: { type: String, default: "" },
  },
  { _id: false },
);

const practiceSchema = new Schema({
  teamId: { type: ObjectId, ref: "Team", required: true, index: true },
  date: { type: Date, required: true },
  startTime: { type: String, default: "17:00" },
  endTime: { type: String, default: "18:30" },
  location: { type: String, default: "" },
  goals: { type: [String], default: [] },
  blocks: { type: [blockSchema], default: [] },
  attendance: {
    type: [new Schema({ playerId: ObjectId, status: String }, { _id: false })],
    default: [],
  },
});

const drillSchema = new Schema(
  {
    academyId: { type: ObjectId, ref: "Academy", required: true },
    createdBy: { type: ObjectId, ref: "User" },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    tags: { type: [String], default: [] },
    diagram: {
      background: { type: String, default: "full" },
      elements: { type: [Mixed], default: [] },
    },
  },
  { timestamps: true },
);

const weeklyPlanSchema = new Schema({
  teamId: { type: ObjectId, ref: "Team", required: true },
  weekStart: { type: String, required: true }, // YYYY-MM-DD (Monday)
  days: {
    // time: HH:MM start on game days (drives the 4-hour alarm). kind: training | game | tournament | recovery | fitness | video | shootaround | off; load 0–3 (unset = suggested)
    type: [new Schema({ day: Number, focus: String, notes: String, kind: String, opponent: String, time: String, place: String, load: Number }, { _id: false })],
    default: [],
  },
  publishedAt: Date,
});
weeklyPlanSchema.index({ teamId: 1, weekStart: 1 }, { unique: true });

const monthlyPlanSchema = new Schema({
  teamId: { type: ObjectId, ref: "Team", required: true },
  month: { type: String, required: true }, // YYYY-MM
  focus: { type: String, default: "" },
  goals: { type: [String], default: [] },
  notes: { type: String, default: "" },
  publishedAt: Date,
});
monthlyPlanSchema.index({ teamId: 1, month: 1 }, { unique: true });

const yearlyProgramSchema = new Schema({
  teamId: { type: ObjectId, ref: "Team", required: true },
  season: { type: String, required: true },
  months: {
    type: [
      new Schema(
        { month: Number, theme: String, goals: [String], keySkills: [String] },
        { _id: false },
      ),
    ],
    default: [],
  },
});
yearlyProgramSchema.index({ teamId: 1, season: 1 }, { unique: true });

const fixtureSchema = new Schema({
  groupIndex: Number,
  round: Number,
  homeTeamId: ObjectId,
  awayTeamId: ObjectId,
  homeScore: Number,
  awayScore: Number,
});

const tournamentSchema = new Schema(
  {
    organizerAcademyId: { type: ObjectId, ref: "Academy", required: true },
    createdBy: { type: ObjectId, ref: "User" },
    name: { type: String, required: true },
    sport: { type: String, default: "Football" },
    startDate: Date,
    teamIds: { type: [ObjectId], default: [] },
    groupCount: { type: Number, default: 2 },
    groups: {
      type: [new Schema({ name: String, teamIds: [ObjectId] }, { _id: false })],
      default: [],
    },
    fixtures: { type: [fixtureSchema], default: [] },
    status: { type: String, enum: ["draft", "drawn", "finished"], default: "draft" },
  },
  { timestamps: true },
);

// One browser or phone that allowed push alarms.
const pushSubSchema = new Schema({
  userId: { type: ObjectId, ref: "User", required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: { p256dh: String, auth: String },
});

// One alarm already sent, so each event alarms once even if the runner overlaps.
const reminderSchema = new Schema({
  key: { type: String, required: true, unique: true },
  sentAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 14 },
});

// Event keys: "p:<practiceId>" for a practice, "g:<teamId>:<YYYY-MM-DD>" for a game day (lib/events.ts).
// A parent's or player's reply for one child and one event.
const rsvpSchema = new Schema({
  event: { type: String, required: true, index: true },
  playerId: { type: ObjectId, ref: "Player", required: true },
  status: { type: String, enum: ["yes", "no"], required: true },
  by: { type: ObjectId, ref: "User" },
}, { timestamps: true });
rsvpSchema.index({ event: 1, playerId: 1 }, { unique: true });

// Carpool for one event: a parent offering seats, or a child who needs a ride.
const rideSchema = new Schema({
  event: { type: String, required: true, index: true },
  kind: { type: String, enum: ["offer", "ask"], required: true },
  userId: { type: ObjectId, ref: "User", required: true },
  userName: String,
  from: { type: String, default: "" },
  contact: { type: String, default: "" },
  seats: { type: Number, default: 0 },
  // offer: children riding along; ask: the one child who needs a ride
  riders: { type: [new Schema({ playerId: ObjectId, name: String, userId: ObjectId }, { _id: false })], default: [] },
});

// One open ride request per child per event (a double click can't make two).
rideSchema.index({ event: 1, "riders.playerId": 1 }, { unique: true, partialFilterExpression: { kind: "ask" } });

function getModel<T extends Schema>(name: string, schema: T) {
  return (models[name] as Model<InferSchemaType<T>>) || model(name, schema);
}

export const User = getModel("User", userSchema);
export const Academy = getModel("Academy", academySchema);
export const Membership = getModel("Membership", membershipSchema);
export const Team = getModel("Team", teamSchema);
export const Player = getModel("Player", playerSchema);
export const Practice = getModel("Practice", practiceSchema);
export const Drill = getModel("Drill", drillSchema);
export const WeeklyPlan = getModel("WeeklyPlan", weeklyPlanSchema);
export const MonthlyPlan = getModel("MonthlyPlan", monthlyPlanSchema);
export const YearlyProgram = getModel("YearlyProgram", yearlyProgramSchema);
export const Tournament = getModel("Tournament", tournamentSchema);

export const PushSub = getModel("PushSub", pushSubSchema);
export const Reminder = getModel("Reminder", reminderSchema);

export const Rsvp = getModel("Rsvp", rsvpSchema);
export const Ride = getModel("Ride", rideSchema);

export const Types = mongoose.Types;
