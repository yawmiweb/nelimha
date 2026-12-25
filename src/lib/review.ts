import { get } from "@/lib/db";

export type ReviewState = {
  status: "pending" | "needs_info" | "approved" | "rejected" | "none";
  note: string | null;
  createdAt: string | null;
  decidedAt: string | null;
  kind: string | null;
};

/**
 * حالة مراجعة الحساب من آخر طلب تحقق. الحسابات اللي مالهاش طلب
 * (الإدارة، الدعم، فريق المدرس) بتتعتبر معتمدة.
 */
export function reviewState(userId: string): ReviewState {
  const row = get<any>(
    `SELECT status, decision_note, created_at, decided_at, kind FROM verification_requests
     WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
    userId
  );
  if (!row) return { status: "none", note: null, createdAt: null, decidedAt: null, kind: null };
  return {
    status: row.status,
    note: row.decision_note ?? null,
    createdAt: row.created_at ?? null,
    decidedAt: row.decided_at ?? null,
    kind: row.kind ?? null,
  };
}

/** المدرس المعتمد بس هو اللي ينشر ويستقبل طلاب. الحساب المعلّق بيجهّز مسودات بس. */
export function teacherApproved(userId: string): boolean {
  try {
    const row = get<any>(`SELECT status FROM teacher_profiles WHERE user_id = ?`, userId);
    return row?.status === "approved";
  } catch {
    return false;
  }
}

export const TEACHER_WAITING_MSG = "حسابك لسه قيد المراجعة، فالنشر واستقبال الطلاب بيتفتحوا بعد الاعتماد. تقدر تجهّز الكورس كمسودة.";
