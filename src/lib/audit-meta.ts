import { countN, moneyText } from "@/lib/format";

/**
 * ترجمة تفاصيل العملية (meta_json) لكلام عربي مقروء.
 * مش بنعرض أي مفتاح تقني ولا كود داخلي: اللي ملوش معنى للبشر بيتشال.
 * القايمة دي بتتشارك بين سجل التدقيق وصفحة تفاصيل العملية.
 */

export const ROLE_NAMES: Record<string, string> = {
  admin: "إدارة", support: "دعم", teacher: "مدرس", student: "طالب", parent: "ولي أمر",
  academy: "فريلانسر", freelancer: "فريلانسر", teacher_team: "فريق مدرس",
};

export const STATUS_NAMES: Record<string, string> = {
  requested: "طلب جديد", confirmed: "اتأكد", delivered: "اتسلّم", canceled: "اتلغى",
  active: "نشط", inactive: "موقوف", published: "منشور", draft: "مسودة",
  paid: "مدفوع", pending: "مستني", rejected: "مرفوض", approved: "معتمد",
  released: "اتصرف", completed: "خلص", open: "مفتوح", closed: "مقفول", paused: "موقوف مؤقتًا",
  refunded: "اترجّع", failed: "فشل", sent: "اتبعت", read: "اتقري", graded: "اتصحح",
  in_progress: "شغال", expired: "انتهى", used: "اتستخدم", available: "متاح", revoked: "اتلغى",
};

// قيم العلامات (flag) في العمليات: بتيجي مفاتيح إنجليزي وبتتعرض بالعربي.
export const FLAG_NAMES: Record<string, string> = {
  is_locked: "مقفول", is_pinned: "مثبّت", is_hidden: "مخفي", is_featured: "مميز",
  is_active: "متاح", is_published: "منشور", is_demo: "حساب تجريبي", is_verified: "موثّق",
  is_free: "مجاني", is_default: "افتراضي", is_closed: "مقفول", is_archived: "مؤرشف",
};

// المفاتيح اللي بتظهر للبشر، بترتيب قراءة منطقي.
export const META_LABELS: Record<string, string> = {
  title: "العنوان", name: "الاسم", label: "الاسم", username: "اسم الدخول",
  role: "الدور", status: "الحالة", kind: "النوع", channel: "القناة",
  price: "السعر", priceCents: "السعر", cents: "المبلغ", amount: "المبلغ",
  count: "العدد", seats: "الكراسي", questions: "الأسئلة", units: "الوحدات",
  users: "عدد الحسابات", courses: "عدد الكورسات", diff: "عدد التغييرات",
  validity: "مدة الصلاحية", zeroed: "عدد اللي اتصفّر", specialties: "التخصصات",
  active: "متاح", value: "القيمة", hasImage: "فيه صورة", byTeacher: "من المدرس",
  flag: "العلامة", email: "البريد", note: "ملاحظة", reason: "السبب",
};

// مفاتيح تقنية مالهاش معنى للبشر، بتتشال بدل ما تتطبع خام.
const HIDDEN = new Set([
  "_action", "versionId", "requestId", "assetId", "offerId", "courseId", "topicId",
  "userId", "id", "entityId", "attemptId", "assessmentId", "bookId", "planId",
]);

const MONEY = new Set(["price", "priceCents", "cents", "amount"]);

export interface MetaLine { key: string; label: string; kind: "money" | "text"; text?: string; cents?: number }

function valueText(k: string, v: unknown): string {
  if (v === true) return "أيوه";
  if (v === false) return "لأ";
  if (Array.isArray(v)) return v.map((x) => valueText(k, x)).filter(Boolean).join(" · ");
  if (v && typeof v === "object") return "";
  const s = String(v);
  if (k === "role") return ROLE_NAMES[s] ?? s;
  if (k === "status") return STATUS_NAMES[s] ?? s;
  if (k === "kind") return s === "buy" ? "شراء" : s === "request" ? "طلب" : s;
  if (k === "flag") return FLAG_NAMES[s] ?? "علامة على العنصر";
  if (k === "label") return STATUS_NAMES[s] ?? s;
  if (k === "validity") return countN(Number(s) || 0, "day");
  return s;
}

/** سطور جاهزة للعرض: مفتاح مفهوم + قيمة عربية. */
export function metaLines(json: string | null | undefined): MetaLine[] {
  if (!json) return [];
  let obj: any;
  try { obj = JSON.parse(json); } catch { return []; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return [];
  const out: MetaLine[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (HIDDEN.has(k)) continue;
    if (v == null || v === "") continue;
    const label = META_LABELS[k];
    if (!label) continue;
    if (MONEY.has(k) && typeof v === "number") { out.push({ key: k, label, kind: "money", cents: v }); continue; }
    const text = valueText(k, v);
    if (!text) continue;
    out.push({ key: k, label, kind: "text", text });
  }
  // العنوان/الاسم الأول قبل الباقي.
  return out.sort((a, b) => {
    const w = (k: string) => (k === "title" || k === "name" || k === "label" ? 0 : k === "role" || k === "status" ? 1 : 2);
    return w(a.key) - w(b.key);
  });
}

/** سطر واحد مختصر لجدول السجل. */
export function metaSummary(json: string | null | undefined): string {
  return metaLines(json).map((l) => (l.kind === "money" ? `${l.label}: ${moneyText((l.cents ?? 0) / 100)}` : `${l.label}: ${l.text}`)).join(" · ");
}
