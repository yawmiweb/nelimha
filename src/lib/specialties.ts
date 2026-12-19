/**
 * ملف واحد للتخصصات: هو اللي بيغذي الفورم اللي بيتعمل بيه الحساب،
 * والحارس اللي بيحمي الصفحات، وقايمة المنصة. مفيش قايمة تانية في أي مكان،
 * فأي تخصص جديد بيتضاف هنا وبس وبيظهر في التلاتة مع بعض.
 */

export interface SpecialtyDef {
  key: string;
  label: string;
  hint: string;
  /** المسارات اللي صاحب التخصص ده يقدر يفتحها. أي مسار تاني في المنطقة = 404. */
  paths: string[];
}

/** تخصصات عضو فريق المدرس — أربعة بس، زي ما المستخدم حددهم. */
export const TEAM_SPECIALTIES: SpecialtyDef[] = [
  {
    key: "grading",
    label: "تصحيح الواجب",
    hint: "الامتحانات والواجبات، تصحيح إجابات الطلاب، ومتابعة الطلاب.",
    paths: ["/app/teacher/assessments", "/app/teacher/students", "/app/teacher/stats"],
  },
  {
    key: "support",
    label: "الدعم",
    hint: "رسايل الطلاب وتذاكر الدعم.",
    paths: ["/app/teacher/support", "/app/teacher/messages"],
  },
  {
    key: "content",
    label: "إنشاء الكورسات ورفع المحاضرات",
    hint: "بناء الكورسات ورفع المحاضرات والملفات.",
    paths: ["/app/teacher/courses", "/app/teacher/lectures", "/app/teacher/storage", "/app/teacher/codes", "/app/teacher/books", "/app/teacher/freelancers", "/app/forum"],
  },
  {
    key: "publish",
    label: "نشر الستوري والجروبات",
    hint: "نشر الستوري وإدارة جروبات الطلاب.",
    paths: ["/app/teacher/story", "/app/teacher/groups", "/app/teacher/announcements"],
  },
];

/** تخصصات الحساب الإداري. نفس الفكرة: بتحدد اللي الحساب يشوفه في الإدارة. */
export const ADMIN_SPECIALTIES: SpecialtyDef[] = [
  { key: "users", label: "المستخدمون والمراجعة", hint: "المستخدمون، قائمة الانتظار، واستعادة كلمة المرور.", paths: ["/app/admin/users", "/app/admin/queue", "/app/admin/password-resets"] },
  { key: "catalog", label: "الكتالوج والكورسات", hint: "الكتالوج والكورسات وإعلانات المنصة.", paths: ["/app/admin/catalog", "/app/admin/courses", "/app/admin/announcements"] },
  { key: "money", label: "الفلوس والاشتراكات", hint: "الاشتراكات والاستهلاك والمستحقات وأرباح المنصة.", paths: ["/app/admin/subscriptions", "/app/admin/usage", "/app/admin/dues", "/app/admin/finance", "/app/admin/wallet", "/app/admin/money", "/app/admin/oneoff"] },
  { key: "comms", label: "التواصل وواتساب", hint: "خدمة واتساب وحملات الإرسال والتذاكر.", paths: ["/app/admin/wa-service", "/app/admin/whatsapp", "/app/admin/tickets"] },
  { key: "system", label: "النظام والإحصائيات", hint: "الإحصائيات وسجل التدقيق وإعدادات النظام.", paths: ["/app/admin/stats", "/app/admin/audit", "/app/admin/settings"] },
];

/**
 * الصفحات المشتركة: كل عضو بيفتحها مهما كان تخصصه.
 * الرئيسية بالمطابقة التامة بس، عشان «/app/admin» ما تفتحش كل الإدارة.
 */
export const SHARED_TEACHER_PATHS = ["/app/teacher/preview"];
// الحساب الإداري الفرعي مابيفتحش لوحة الإدارة الكاملة (فيها فلوس وطلبات) — بيبدأ من تخصصه.
export const SHARED_ADMIN_PATHS: string[] = [];

/** مفاتيح قديمة كانت بتتخزن في permissions_json — بتتقري زي الجديدة. */
const LEGACY: Record<string, string> = {
  exams: "grading", students: "grading", grading: "grading",
  content: "content", support: "support", community: "publish", publish: "publish",
};

/** بيحوّل أي مدخل (مصفوفة، JSON، مفصول بفواصل) لمفاتيح تخصصات معروفة. */
export function normalizeSpecialties(raw: string[] | string | null | undefined, list: SpecialtyDef[] = TEAM_SPECIALTIES): string[] {
  const known = new Set(list.map((s) => s.key));
  let items: string[] = [];
  if (Array.isArray(raw)) items = raw.map(String);
  else if (typeof raw === "string") {
    const text = raw.trim();
    if (text.startsWith("[")) {
      try { items = (JSON.parse(text) as unknown[]).map(String); } catch { items = []; }
    } else items = text.split(",");
  }
  const out: string[] = [];
  for (const item of items) {
    const key = LEGACY[item.trim()] ?? item.trim();
    if (known.has(key) && !out.includes(key)) out.push(key);
  }
  return out;
}

/** المسارات المسموحة لمجموعة تخصصات (بترجع فاضية لو مفيش تخصص). */
export function allowedPaths(raw: string[] | string | null | undefined, list: SpecialtyDef[] = TEAM_SPECIALTIES, shared: string[] = []): string[] {
  const keys = normalizeSpecialties(raw, list);
  const paths = new Set(shared);
  for (const def of list) if (keys.includes(def.key)) def.paths.forEach((p) => paths.add(p));
  return [...paths];
}

/** المسار ده مفتوح للمسارات المسموحة؟ الرئيسية بمطابقة تامة، والباقي بالبادئة. */
export function pathAllowed(pathname: string, allowed: string[]): boolean {
  const p = (pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  return allowed.some((a) => {
    const root = a.replace(/\/+$/, "") || "/";
    if (root === "/app/teacher" || root === "/app/admin") return p === root;
    return p === root || p.startsWith(root + "/");
  });
}

/** أسماء التخصصات بالعربي لعرضها في القوايم والبادجات. */
export function specialtyLabels(raw: string[] | string | null | undefined, list: SpecialtyDef[] = TEAM_SPECIALTIES): string[] {
  const keys = normalizeSpecialties(raw, list);
  return list.filter((s) => keys.includes(s.key)).map((s) => s.label);
}
