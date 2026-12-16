import { all, get, run, id, nowIso } from "./db";

export type FreqMode = "once" | "count" | "always" | "alternate";

export interface Announcement {
  id: string;
  owner_user_id: string;
  owner_kind: string;
  title: string;
  body: string;
  style_key: string;
  placement: string;
  audience_json: string;
  courses_json: string;
  freq_mode: FreqMode;
  freq_n: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number;
  created_at: string;
}

export interface AnnouncementAudience {
  roles?: string[];
  systems?: string[];
  grades?: string[];
}

export const ANNOUNCEMENT_STYLES: { key: string; label: string }[] = [
  { key: "glow", label: "توهج بنفسجي" },
  { key: "cream", label: "كريمي هادي" },
  { key: "night", label: "ليلي" },
  { key: "peach", label: "خوخي" },
];

export const FREQ_OPTIONS: { key: FreqMode; label: string }[] = [
  { key: "once", label: "مرة واحدة لكل شخص" },
  { key: "count", label: "عدد مرات محدّد" },
  { key: "always", label: "كل مرة يفتح" },
  { key: "alternate", label: "بالتناوب (مرة آه ومرة لأ)" },
];

export const ROLE_KEYS: { key: string; label: string }[] = [
  { key: "student", label: "الطلاب" },
  { key: "teacher", label: "المدرسون" },
  { key: "academy", label: "الأكاديميات" },
  { key: "parent", label: "أولياء الأمور" },
];

export function parseAudience(raw: string): AnnouncementAudience {
  try { const o = JSON.parse(raw || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}

export function parseCourses(raw: string): string[] {
  try { const o = JSON.parse(raw || "[]"); return Array.isArray(o) ? o.map(String) : []; } catch { return []; }
}

/** هل الإعلان مستحق الظهور للمستخدم ده؟ */
export function announcementDue(a: Announcement, userId: string, userRoles: string[], enrolledCourseIds: string[]) {
  const now = Date.now();
  if (!a.is_active) return false;
  if (a.starts_at && new Date(a.starts_at).getTime() > now) return false;
  if (a.ends_at && new Date(a.ends_at).getTime() < now) return false;

  const aud = parseAudience(a.audience_json);
  if (aud.roles && aud.roles.length && !aud.roles.some((r) => userRoles.includes(r))) return false;

  const courses = parseCourses(a.courses_json);
  if (courses.length && a.owner_kind !== "admin") {
    if (!courses.some((c) => enrolledCourseIds.includes(c))) return false;
  }

  const view = get<any>(`SELECT seen_count FROM announcement_views WHERE announcement_id = ? AND user_id = ?`, a.id, userId);
  const seen = Number(view?.seen_count ?? 0);
  if (a.freq_mode === "once") return seen < 1;
  if (a.freq_mode === "count") return seen < Math.max(1, Number(a.freq_n || 1));
  if (a.freq_mode === "alternate") return seen % 2 === 0;
  return true;
}

/** الإعلانات المستحقة للمستخدم، واحد لكل مالك (الأحدث). */
export function dueAnnouncements(userId: string, userRoles: string[], enrolledCourseIds: string[], placement: "in" | "out" = "in") {
  const rows = all<Announcement>(
    `SELECT * FROM announcements WHERE is_active = 1 AND (placement = ? OR placement = 'both') ORDER BY created_at DESC`, placement
  );
  const picked: Announcement[] = [];
  const seenOwners = new Set<string>();
  for (const a of rows) {
    if (seenOwners.has(a.owner_user_id)) continue;
    if (!announcementDue(a, userId, userRoles, enrolledCourseIds)) continue;
    seenOwners.add(a.owner_user_id);
    picked.push(a);
  }
  return picked.slice(0, 2);
}

export function markSeen(announcementId: string, userId: string) {
  const row = get<any>(`SELECT seen_count FROM announcement_views WHERE announcement_id = ? AND user_id = ?`, announcementId, userId);
  if (row) {
    run(`UPDATE announcement_views SET seen_count = seen_count + 1, last_seen_at = ? WHERE announcement_id = ? AND user_id = ?`, nowIso(), announcementId, userId);
  } else {
    run(`INSERT INTO announcement_views (announcement_id, user_id, seen_count, last_seen_at) VALUES (?,?,1,?)`, announcementId, userId, nowIso());
  }
}

export function createAnnouncement(input: {
  ownerId: string; ownerKind: string; title: string; body: string; styleKey: string;
  placement: string; audience: AnnouncementAudience; courses: string[];
  freqMode: FreqMode; freqN: number; startsAt?: string | null; endsAt?: string | null;
}) {
  const aid = id("ann");
  run(
    `INSERT INTO announcements (id, owner_user_id, owner_kind, title, body, style_key, placement, audience_json, courses_json, freq_mode, freq_n, starts_at, ends_at, is_active, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`,
    aid, input.ownerId, input.ownerKind, input.title, input.body, input.styleKey, input.placement,
    JSON.stringify(input.audience ?? {}), JSON.stringify(input.courses ?? []),
    input.freqMode, input.freqN, input.startsAt ?? null, input.endsAt ?? null, nowIso()
  );
  return aid;
}

export function listAnnouncements(ownerId: string) {
  return all<Announcement>(`SELECT * FROM announcements WHERE owner_user_id = ? ORDER BY created_at DESC`, ownerId);
}
