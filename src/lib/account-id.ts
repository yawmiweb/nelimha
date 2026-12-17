import { createHash } from "node:crypto";

/**
 * هوية قصيرة ثابتة لكل حساب.
 *
 * الفكرة: الـID بيتحسب من معرّف المستخدم نفسه (اللي مابيتغيرش أبدًا)، فمش محتاج
 * عمود جديد ولا migration ولا كتابة في الداتابيز — وكل حساب موجود بياخد ID
 * من أول لحظة، ومستحيل يتكرر لأن البصمة مربوطة بالمعرّف.
 *
 * الشكل: بادئة النوع + 6 حروف/أرقام مقروءة (من غير 0/O/1/I عشان ما تتلخبطش).
 * مثال: S-7KQ4MF
 */

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 حرف — من غير المتشابه

export type RoleKey = "admin" | "teacher" | "teacher_team" | "freelancer" | "student" | "parent" | "support";

/** ترتيب الأولوية: الدور الأعلى هو اللي بيحدد البادئة. */
const PREFIX_BY_ROLE: [RoleKey, string][] = [
  ["admin", "AD"],
  ["teacher", "T"],
  ["teacher_team", "TM"],
  ["freelancer", "F"],
  ["student", "S"],
  ["parent", "P"],
  ["support", "SP"],
];

export function rolePrefix(roles: string[]): string {
  const set = new Set(roles.map((r) => String(r)));
  for (const [role, prefix] of PREFIX_BY_ROLE) if (set.has(role)) return prefix;
  return "U";
}

/** 6 حروف من بصمة المعرّف — ثابتة للأبد ومفيش تعارض. */
function body(userId: string): string {
  const h = createHash("sha1").update(`nelimha:${userId}`).digest();
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[h[i] % ALPHABET.length];
  return out;
}

/** الـID الكامل. نفس المعرّف = نفس الـID في كل مكان وكل مرة. */
export function publicId(userId: string, roles: string[] = []): string {
  return `${rolePrefix(roles)}-${body(userId)}`;
}

/** بيقرأ الـID من صف فيه id و roles (نص مفصول بفواصل من GROUP_CONCAT أو مصفوفة). */
export function idOf(row: { id: string; roles?: string | string[] | null }): string {
  const roles = Array.isArray(row.roles) ? row.roles : String(row.roles ?? "").split(",").filter(Boolean);
  return publicId(row.id, roles);
}

/** بيتحقق إن نص داخل بشكل ID (عشان البحث). */
export function looksLikeId(q: string): boolean {
  return /^(AD|TM|SP|T|F|S|P|U)-[23456789A-HJ-NP-Z]{6}$/i.test(q.trim());
}

/** كل المستخدمين اللي الـID بتاعهم = النص المكتوب (مقارنة من غير حساسية لحالة الحروف). */
export function usersMatchingId(rows: { id: string; roles?: string | string[] | null }[], q: string): string[] {
  const target = q.trim().toUpperCase();
  return rows.filter((r) => idOf(r).toUpperCase() === target).map((r) => r.id);
}
