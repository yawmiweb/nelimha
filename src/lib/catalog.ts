import { all, get } from "./db";

export function systems() {
  return all<any>(`SELECT * FROM education_systems ORDER BY sort`);
}
export function grades() {
  return all<any>(`SELECT g.*, s.name_ar AS system_name FROM grade_levels g JOIN education_systems s ON s.id = g.system_id ORDER BY s.sort, g.sort`);
}
export function branches() {
  return all<any>(
    `SELECT b.*, g.name_ar AS grade_name, s.name_ar AS system_name FROM branches b
     JOIN grade_levels g ON g.id = b.grade_level_id JOIN education_systems s ON s.id = g.system_id
     ORDER BY s.sort, g.sort, b.sort, b.name_ar`
  );
}
export function subjects() {
  return all<any>(`SELECT sub.*, s.name_ar AS system_name FROM subjects sub JOIN education_systems s ON s.id = sub.system_id ORDER BY s.sort, sub.name_ar`);
}
export function currentYear(systemId: string) {
  return get<any>(`SELECT * FROM academic_years WHERE system_id = ? AND is_current = 1`, systemId);
}
export function publishedCourses(filters: { system?: string; grade?: string; subject?: string; price?: string; q?: string } = {}) {
  const where: string[] = [`c.status = 'published'`];
  const params: any[] = [];
  if (filters.system) { where.push(`c.education_system_id = ?`); params.push(filters.system); }
  if (filters.grade) { where.push(`c.grade_level_id = ?`); params.push(filters.grade); }
  if (filters.subject) { where.push(`c.subject_id = ?`); params.push(filters.subject); }
  if (filters.price === "free") where.push(`c.price_cents = 0`);
  if (filters.price === "paid") where.push(`c.price_cents > 0`);
  if (filters.q) {
    where.push(`(c.title LIKE ? OR c.description LIKE ? OR u.full_name LIKE ? OR tp.display_name LIKE ?)`);
    params.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
  }
  // أولوية الظهور: المدرس المشترك في ميزة «أولوية الظهور في البحث» بيطلع قبل غيره.
  // الأولوية للمشترك في ميزة «أولوية الظهور في البحث» جوه خطته + كلمات معتمدة من الإدارة.
  const prioritySql = `EXISTS (SELECT 1 FROM teacher_search_keywords k
      JOIN teacher_subscriptions ts ON ts.teacher_user_id = k.teacher_user_id AND ts.status = 'active'
      JOIN plans pl ON pl.id = ts.plan_id
      WHERE k.teacher_user_id = c.teacher_user_id AND k.status = 'active' AND pl.domain_included = 1)`;
  // البحث باسم مدرس أو بكلمة بحث: المشتركين بس هما اللي يظهروا.
  if (filters.q) {
    const like = `%${filters.q}%`;
    try {
      const nameHit = get<any>(`SELECT 1 AS x FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'teacher' WHERE u.full_name LIKE ? LIMIT 1`, like);
      const kwHit = get<any>(`SELECT 1 AS x FROM teacher_search_keywords k
        JOIN teacher_subscriptions ts ON ts.teacher_user_id = k.teacher_user_id AND ts.status = 'active'
        JOIN plans pl ON pl.id = ts.plan_id
        WHERE k.status = 'active' AND pl.domain_included = 1 AND (k.keywords LIKE ? OR k.username LIKE ?) LIMIT 1`, like, like);
      if (nameHit || kwHit) where.push(prioritySql);
    } catch {}
  }
  const sql = (order: string) => `SELECT c.*, u.full_name AS teacher_name, tp.display_name AS teacher_display, tp.theme_key AS teacher_theme,
            sub.name_ar AS subject_name, g.name_ar AS grade_name, s.name_ar AS system_name,
            ay.label AS year_label,
            (SELECT COUNT(*) FROM lectures l JOIN course_units cu ON cu.id = l.unit_id
               WHERE cu.course_id = c.id AND l.is_published = 1) AS lectures_count,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS students_count
     FROM courses c
     JOIN users u ON u.id = c.teacher_user_id
     LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
     LEFT JOIN subjects sub ON sub.id = c.subject_id
     LEFT JOIN grade_levels g ON g.id = c.grade_level_id
     LEFT JOIN education_systems s ON s.id = c.education_system_id
     LEFT JOIN academic_years ay ON ay.id = c.academic_year_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${order}, c.published_at DESC`;
  try { return all<any>(sql(prioritySql + " DESC"), ...params); }
  catch { return all<any>(sql("c.published_at"), ...params); }
}


/** تخصصات الفريلانسر، من الجدول، فالزيادة بتبقى صف واحد مش كود. */
export function freelancerSpecialties(): { id: string; name_ar: string; group_ar: string }[] {
  return all<{ id: string; name_ar: string; group_ar: string }>(
    `SELECT id, name_ar, group_ar FROM freelancer_specialties ORDER BY sort, name_ar`
  );
}


/** المحافظات المصرية، من الجدول، فالإضافة صف واحد. */
export function governorates(): { id: string; name_ar: string }[] {
  const rows = all<{ id: string; name_ar: string }>(`SELECT id, name_ar FROM governorates ORDER BY sort`);
  // لو الجدول فاضي (قاعدة قديمة اتعملت قبل ما المحافظات تتزرع)، بنرجع القايمة
  // الثابتة بدل ما نسيب المستخدم قدام قايمة فاضية مايقدرش يكمل تسجيله.
  return rows.length ? rows : FALLBACK_GOVERNORATES;
}

const FALLBACK_GOVERNORATES: { id: string; name_ar: string }[] = [
  "القاهرة", "الجيزة", "الإسكندرية", "القليوبية", "الشرقية", "الدقهلية", "البحيرة", "المنوفية",
  "الغربية", "كفر الشيخ", "دمياط", "بورسعيد", "الإسماعيلية", "السويس", "شمال سيناء", "جنوب سيناء",
  "بني سويف", "الفيوم", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان", "البحر الأحمر",
  "الوادي الجديد", "مطروح",
].map((name, i) => ({ id: `gov_${String(i + 1).padStart(2, "0")}`, name_ar: name }));
