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
