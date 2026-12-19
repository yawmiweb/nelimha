import { countN, moneyText } from "@/lib/format";
import { all } from "@/lib/db";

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
  // حالات فحص أسعار المزودين: كانت بتطلع خام بالإنجليزي في السجل
  ok: "تمام", no_url: "مفيش لينك", no_price: "مفيش سعر في الصفحة",
  country_unknown: "مسار غير معروف", currency_mismatch: "عملة مختلفة", parse_failed: "تعذّر قراءة الصفحة",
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
  active: "متاح", value: "القيمة", hasImage: "الغلاف", byTeacher: "من المدرس",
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
  if (k === "hasImage") return v === true || v === "true" ? "مرفوع" : "مش مرفوع";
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

/**
 * اسم العنصر اللي العملية أثرت عليه: أي عملية لازم تقول على أنهي حاجة حصلت،
 * مش نوعها بس. كل نوع بيتقرأ من جدوله، واللي ملوش اسم بيتعرض بالكود بتاعه.
 */
export function subjectOf(entityType: string | null | undefined, entityId: string | null | undefined): { name: string; href?: string } {
  if (!entityId) return { name: "" };
  const one = <T,>(sql: string, ...args: any[]) => all<T>(sql, ...args)[0];
  switch (entityType) {
    case "user": {
      const u = one<{ full_name: string; phone: string }>(`SELECT full_name, phone FROM users WHERE id = ?`, entityId);
      return u ? { name: u.full_name, href: `/app/admin/users?q=${encodeURIComponent(u.full_name)}` } : { name: "" };
    }
    case "course":
    case "courses": {
      const c = one<{ title: string }>(`SELECT title FROM courses WHERE id = ?`, entityId);
      return c ? { name: c.title, href: "/app/admin/courses" } : { name: "" };
    }
    case "assessment": {
      const a = one<{ title: string }>(`SELECT title FROM assessments WHERE id = ?`, entityId);
      return a ? { name: a.title } : { name: "" };
    }
    case "books":
    case "book": {
      const b = one<{ title: string }>(`SELECT title FROM books WHERE id = ?`, entityId);
      return b ? { name: b.title } : { name: "" };
    }
    case "book_orders": {
      const o = one<{ title: string; full_name: string }>(
        `SELECT b.title, u.full_name FROM book_orders o JOIN books b ON b.id = o.book_id JOIN users u ON u.id = o.student_user_id WHERE o.id = ?`, entityId);
      return o ? { name: `${o.title} · ${o.full_name}` } : { name: "" };
    }
    case "center_codes": {
      const c = one<{ code: string; seats: number; used: number }>(`SELECT code, seats, used FROM center_codes WHERE id = ?`, entityId);
      return c ? { name: c.code } : { name: "" };
    }
    case "center_code_uses": {
      const c = one<{ code: string; full_name: string }>(
        `SELECT c.code, u.full_name FROM center_code_uses cu JOIN center_codes c ON c.id = cu.code_id JOIN users u ON u.id = cu.user_id WHERE cu.id = ?`, entityId);
      return c ? { name: `${c.code} · ${c.full_name}` } : { name: "" };
    }
    case "forum_topics": {
      const t = one<{ title: string }>(`SELECT title FROM forum_topics WHERE id = ?`, entityId);
      return t ? { name: t.title, href: `/app/forum/${entityId}` } : { name: "" };
    }
    case "forum_replies": {
      const t = one<{ title: string }>(
        `SELECT t.title FROM forum_replies r JOIN forum_topics t ON t.id = r.topic_id WHERE r.id = ?`, entityId);
      return t ? { name: t.title } : { name: "" };
    }
    case "plan":
    case "storage_plan": {
      const p = one<{ name_ar: string }>(`SELECT name_ar FROM plans WHERE id = ?`, entityId);
      return p ? { name: p.name_ar } : { name: "" };
    }
    case "teacher_story": {
      const t = one<{ full_name: string }>(
        `SELECT u.full_name FROM teacher_stories s JOIN users u ON u.id = s.teacher_user_id WHERE s.id = ?`, entityId);
      return t ? { name: t.full_name } : { name: "" };
    }
    case "platform_expenses": {
      const e = one<{ label: string }>(`SELECT label FROM platform_expenses WHERE id = ?`, entityId);
      return e ? { name: e.label } : { name: "" };
    }
    case "freelance_requests": {
      const r = one<{ title: string }>(`SELECT title FROM freelance_requests WHERE id = ?`, entityId);
      return r ? { name: r.title } : { name: "" };
    }
    case "freelance_deals": {
      const d = one<{ title: string }>(
        `SELECT r.title FROM freelance_deals d JOIN freelance_requests r ON r.id = d.request_id WHERE d.id = ?`, entityId);
      return d ? { name: d.title } : { name: "" };
    }
    case "freelance_offers": {
      const o = one<{ title: string }>(
        `SELECT r.title FROM freelance_offers f JOIN freelance_requests r ON r.id = f.request_id WHERE f.id = ?`, entityId);
      return o ? { name: o.title } : { name: "" };
    }
    default:
      return { name: "" };
  }
}
