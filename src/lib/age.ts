export type Side = "kids" | "adults";

export function ageOn(birthDate: Date | string, on: Date = new Date()) {
  const b = new Date(birthDate);
  let age = on.getFullYear() - b.getFullYear();
  const m = on.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < b.getDate())) age--;
  return age;
}

/** 16 and under → kids, 17 and over → adults. */
export function sideFor(birthDate: Date | string): Side {
  return ageOn(birthDate) <= 16 ? "kids" : "adults";
}

export function ageWarning(birthDate: Date | string): string | null {
  const a = ageOn(birthDate);
  if (a < 6) return `Age ${a} is below 6 (counted as Kids)`;
  if (a > 45) return `Age ${a} is above 45 (counted as Adults)`;
  return null;
}

/** Theme for a group of players: kids, adults or neutral when mixed. */
export function teamTheme(birthDates: (Date | string)[]): "kids" | "adults" | "neutral" {
  if (birthDates.length === 0) return "neutral";
  const sides = new Set(birthDates.map(sideFor));
  return sides.size === 1 ? [...sides][0] : "neutral";
}
