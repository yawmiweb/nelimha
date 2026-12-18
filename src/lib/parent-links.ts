import { all, get } from "./db";

/**
 * ربط ولي الأمر بالطالب: الوصول بيتفتح بس لما الطرف التاني يوافق.
 * صف «active» من غير decided_at معناها ربط قديم اتعمل قبل ما نوضّب الموافقة،
 * ومفيش دليل إن الطالب وافق عليه — فما بيمنحش وصول لحد ما يتأكد تاني.
 */
export const VALID_LINK_SQL = "status = 'active' AND decided_at IS NOT NULL";

export function parentCanSee(parentUserId: string, studentUserId: string): boolean {
  return Boolean(
    get<any>(
      `SELECT 1 AS ok FROM parent_student_links
        WHERE parent_user_id = ? AND student_user_id = ? AND ${VALID_LINK_SQL}`,
      parentUserId, studentUserId
    )
  );
}

/** الأبناء المرتبطون اللي فعلاً ليهم وصول، ونفس القايمة فيها الروابط اللي محتاجة تأكيد تاني. */
export function childrenOf(parentUserId: string) {
  const rows = all<any>(
    `SELECT l.*, u.full_name, u.phone,
            (l.status = 'active' AND l.decided_at IS NOT NULL) AS granted
       FROM parent_student_links l JOIN users u ON u.id = l.student_user_id
      WHERE l.parent_user_id = ?
      ORDER BY l.created_at DESC`,
    parentUserId
  );
  return {
    all: rows,
    granted: rows.filter((r) => Number(r.granted) === 1),
    unconfirmed: rows.filter((r) => r.status === "active" && !r.decided_at),
    pending: rows.filter((r) => r.status === "pending"),
  };
}

/** أولياء الأمور اللي ليهم وصول فعلي لطالب — بيتستخدموا في إشعارات النتايج. */
export function verifiedParentsOf(studentUserId: string): string[] {
  return all<any>(
    `SELECT parent_user_id FROM parent_student_links WHERE student_user_id = ? AND ${VALID_LINK_SQL}`,
    studentUserId
  ).map((r) => r.parent_user_id as string);
}
