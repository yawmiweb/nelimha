import { all, get } from "@/lib/db";
import { childrenOf } from "@/lib/parent-links";

export type Due = {
  orderId: string;
  childId: string;
  childName: string;
  courseId: string;
  courseTitle: string;
  amountCents: number;
  status: string;
  reference: string;
  gives: string;
};

/**
 * مستحقات ولي الأمر: أي اشتراك كورس لابن مربوط بموافقة ولسه متدفعش.
 * الكورس المدفوع مابيظهرش هنا خالص، عشان الشاشة تبقى «اللي عليه» مش كتالوج المنصة.
 */
export function parentDues(parentUserId: string): Due[] {
  const kids = childrenOf(parentUserId).all.filter((l: any) => l.status === "active" && l.decided_at);
  const out: Due[] = [];
  for (const kid of kids) {
    const rows = all<any>(
      `SELECT o.id, o.course_id, o.amount_cents, o.status, o.reference, c.title,
              (SELECT COUNT(*) FROM lectures l JOIN course_units cu ON cu.id = l.unit_id
                 WHERE cu.course_id = c.id AND l.is_published = 1) AS lectures
         FROM subscription_orders o JOIN courses c ON c.id = o.course_id
        WHERE o.student_user_id = ? AND o.status IN ('awaiting_payment','proof_uploaded','under_review')
        ORDER BY o.amount_cents DESC`,
      kid.student_user_id
    );
    for (const r of rows) {
      out.push({
        orderId: String(r.id),
        childId: String(kid.student_user_id),
        childName: String(kid.full_name ?? ""),
        courseId: String(r.course_id),
        courseTitle: String(r.title ?? ""),
        amountCents: Number(r.amount_cents ?? 0),
        status: String(r.status),
        reference: String(r.reference ?? ""),
        gives: r.lectures ? `${Number(r.lectures)} محاضرة مسجّلة وواجبات مصححة ومتابعة` : "محتوى الكورس كامل بعد التفعيل",
      });
    }
  }
  return out.sort((a, b) => b.amountCents - a.amountCents);
}

/** الطلب ده لابن مربوط بولي الأمر ده؟ (بيتحقق قبل أي عرض أو دفع) */
export function parentOwnsOrder(parentUserId: string, orderId: string): any | null {
  const order = get<any>(`SELECT * FROM subscription_orders WHERE id = ?`, orderId);
  if (!order) return null;
  return parentDues(parentUserId).some((d) => d.orderId === orderId) ? order : null;
}
