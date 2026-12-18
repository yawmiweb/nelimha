import { all, get, nowIso, run } from "./db";
import type { SessionUser } from "./auth";

/**
 * محادثات الدعم: نفس جدول التذاكر القديم (support_tickets / ticket_messages)،
 * بس بتتعرض كمحادثة: رسايل ورا بعض، مرفقات (صورة/تسجيل صوت)، ومؤشر «مقروء»
 * لكل واحد في المحادثة. المؤشر متخزن في app_settings عشان مفيش جدول جديد.
 */

export const CLOSED_STATUSES = ["closed", "resolved"];

export function isTicketClosed(ticket: any): boolean {
  return CLOSED_STATUSES.includes(String(ticket?.status ?? ""));
}

export function teacherIdOfTicket(ticket: any): string | null {
  if (!ticket) return null;
  if (ticket.scope === "teacher") return ticket.scope_id ?? null;
  if (ticket.scope === "course" && ticket.scope_id) {
    return get<any>(`SELECT teacher_user_id FROM courses WHERE id = ?`, ticket.scope_id)?.teacher_user_id ?? null;
  }
  return null;
}

export function scopeLabel(ticket: any): string {
  if (!ticket) return "دعم نِلِمّها";
  if (ticket.scope === "teacher") {
    const t = ticket.scope_id ? get<any>(`SELECT display_name FROM teacher_profiles WHERE user_id = ?`, ticket.scope_id) : null;
    return t?.display_name ? `دعم المدرس: ${t.display_name}` : "دعم المدرس";
  }
  if (ticket.scope === "course") {
    const c = ticket.scope_id ? get<any>(`SELECT title FROM courses WHERE id = ?`, ticket.scope_id) : null;
    return c?.title ? `سؤال في كورس ${c.title}` : "سؤال في كورس";
  }
  return "دعم نِلِمّها";
}

/** الطرف التاني في المحادثة — اللي بيوصله إشعار لما حد يكتب. */
export function counterpartIds(ticket: any): string[] {
  if (!ticket) return [];
  if (ticket.scope === "platform") {
    return all<any>(`SELECT user_id FROM user_roles WHERE role IN ('admin','support')`).map((r) => String(r.user_id));
  }
  const t = teacherIdOfTicket(ticket);
  return t ? [t] : [];
}

const readKey = (ticketId: string, userId: string) => `tkread:${ticketId}:${userId}`;

export function markTicketRead(ticketId: string, userId: string) {
  run(
    `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    readKey(ticketId, userId), nowIso()
  );
}

export function lastReadAt(ticketId: string, userId: string): string {
  return String(get<any>(`SELECT value FROM app_settings WHERE key = ?`, readKey(ticketId, userId))?.value ?? "");
}

export function unreadCount(ticketId: string, userId: string): number {
  return Number(get<any>(
    `SELECT COUNT(*) c FROM ticket_messages
      WHERE ticket_id = ? AND (author_user_id IS NULL OR author_user_id <> ?) AND created_at > ?`,
    ticketId, userId, lastReadAt(ticketId, userId)
  )?.c ?? 0);
}

export interface ThreadAsset {
  id: string; kind: string; mime: string; original_name: string | null; byte_size: number;
}
export interface ThreadMessage {
  id: string; body: string; created_at: string; author_user_id: string | null; is_staff: number;
  author_name: string | null; author_roles: string | null; attachments: ThreadAsset[];
}

export function ticketThread(ticketId: string): ThreadMessage[] {
  const messages = all<any>(
    `SELECT m.*, u.full_name AS author_name,
            (SELECT group_concat(r.role, ',') FROM user_roles r WHERE r.user_id = m.author_user_id) AS author_roles
       FROM ticket_messages m LEFT JOIN users u ON u.id = m.author_user_id
      WHERE m.ticket_id = ? ORDER BY m.created_at, m.id`, ticketId
  );
  const assets = all<any>(
    `SELECT ta.message_id, a.id, a.kind, a.mime, a.original_name, a.byte_size
       FROM ticket_attachments ta JOIN media_assets a ON a.id = ta.asset_id
      WHERE ta.message_id IN (SELECT id FROM ticket_messages WHERE ticket_id = ?)
      ORDER BY ta.message_id, a.created_at`, ticketId
  );
  const byMessage = new Map<string, ThreadAsset[]>();
  for (const a of assets) {
    const list = byMessage.get(String(a.message_id)) ?? [];
    list.push({ id: a.id, kind: a.kind, mime: a.mime, original_name: a.original_name, byte_size: Number(a.byte_size ?? 0) });
    byMessage.set(String(a.message_id), list);
  }
  return messages.map((m) => ({ ...m, attachments: byMessage.get(String(m.id)) ?? [] }));
}

/** وصف اللي كتب الرسالة: اسمه ودوره، عشان يبان مين اللي بيرد. */
export function authorLabel(m: ThreadMessage, viewer: SessionUser, teacherId: string | null): { name: string; role: string } {
  if (m.author_user_id && m.author_user_id === viewer.id) return { name: "أنت", role: "" };
  const roles = String(m.author_roles ?? "").split(",").filter(Boolean);
  if (roles.includes("admin")) return { name: m.author_name ?? "الإدارة", role: "مالك المنصة" };
  if (roles.includes("support")) return { name: m.author_name ?? "فريق الدعم", role: "فريق الدعم" };
  if (teacherId && m.author_user_id === teacherId) return { name: m.author_name ?? "المدرس", role: "المدرس" };
  if (m.is_staff === 1) return { name: m.author_name ?? "فريق الدعم", role: "فريق الدعم" };
  return { name: m.author_name ?? "الطالب", role: "" };
}

/** عدّاد غير المقروء لكل محادثة في قايمة واحدة — استعلام واحد بدل واحد لكل صف. */
export function unreadMap(userId: string): Record<string, number> {
  const rows = all<any>(
    `SELECT m.ticket_id, COUNT(*) c
       FROM ticket_messages m
      WHERE (m.author_user_id IS NULL OR m.author_user_id <> ?)
        AND m.created_at > COALESCE((SELECT s.value FROM app_settings s WHERE s.key = 'tkread:' || m.ticket_id || ':' || ?), '')
      GROUP BY m.ticket_id`, userId, userId
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[String(r.ticket_id)] = Number(r.c ?? 0);
  return out;
}

/**
 * المدرسون اللي يحق للمستخدم يفتح معاهم محادثة دعم: الطالب اللي مشترك في كورساتهم،
 * أو ولي الأمر المرتبط بطالب مشترك. مفيش مدرس تاني.
 */
export function relatedTeachers(userId: string): { teacher_user_id: string; display_name: string }[] {
  return all<any>(
    `SELECT c.teacher_user_id, tp.display_name FROM enrollments e
       JOIN courses c ON c.id = e.course_id JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
      WHERE e.student_user_id = ? AND e.status = 'active'
      GROUP BY c.teacher_user_id
     UNION
     SELECT c.teacher_user_id, tp.display_name FROM parent_student_links l
       JOIN enrollments e ON e.student_user_id = l.student_user_id AND e.status = 'active'
       JOIN courses c ON c.id = e.course_id JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
      WHERE l.parent_user_id = ? AND l.status = 'active' AND l.decided_at IS NOT NULL
      GROUP BY c.teacher_user_id`,
    userId, userId
  );
}

export function canReachTeacher(userId: string, teacherUserId: string): boolean {
  return relatedTeachers(userId).some((t) => t.teacher_user_id === teacherUserId);
}
