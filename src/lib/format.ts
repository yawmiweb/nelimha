const dateFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo",
});
const dateTimeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo",
});

export function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return dateFmt.format(d);
}
export function fmtDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return dateTimeFmt.format(d);
}
export function fmtRelative(iso?: string | null) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${h} ساعة`;
  const d = Math.round(h / 24);
  if (d < 30) return `قبل ${d} يوم`;
  return fmtDate(iso);
}
export function money(cents: number) {
  const egp = cents / 100;
  return `${egp.toLocaleString("ar-EG-u-nu-latn", { maximumFractionDigits: 0 })} ج.م`;
}
/** أرقام عربية-هندية، عشان الأرقام تبان زي باقي النصوص */
export function ar(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

export function pct(n: number) {
  return `${Math.round(n)}%`;
}
export const STATUS_LABELS: Record<string, string> = {
  draft: "مسودة", pending: "قيد المراجعة", needs_info: "يحتاج استكمال", approved: "مقبول",
  rejected: "مرفوض", suspended: "موقوف", active: "نشط", expired: "منتهي", revoked: "ملغي",
  published: "منشور", archived: "مؤرشف", in_progress: "قيد الحل", submitted: "تم التسليم",
  graded: "مصحح", awaiting_payment: "في انتظار الدفع", proof_uploaded: "إثبات مرفوع",
  under_review: "قيد مراجعة الدفع", confirmed: "مؤكد", cancelled: "ملغي",
  new: "جديدة", in_review: "قيد المراجعة", waiting_user: "بانتظار المستخدم", resolved: "تم الحل",
  closed: "مغلقة", escalated: "مصعّدة", open: "مفتوح", answered: "تم الرد", free: "مجاني",
  one_time: "دفعة واحدة", monthly: "شهري", term: "بالترم", yearly: "سنوي",
  homework: "واجب", exam: "امتحان", practice: "تدريب", single: "اختيار واحد",
  multi: "اختيار متعدد", truefalse: "صح/خطأ", manual: "مقالي", platform: "دعم نِلِمّها",
  teacher: "دعم المدرس", academy: "دعم الأكاديمية", student: "طالب", parent: "ولي أمر",
  admin: "إدارة", support: "دعم", teacher_team: "فريق المدرس", global: "عام",
};
export function label(key?: string | null) {
  if (!key) return "—";
  return STATUS_LABELS[key] ?? key;
}
export const BADGE_CLASS: Record<string, string> = {
  approved: "badge-success", active: "badge-success", confirmed: "badge-success", graded: "badge-success",
  resolved: "badge-success", published: "badge-success", submitted: "badge-info", in_progress: "badge-info",
  pending: "badge-warn", under_review: "badge-warn", needs_info: "badge-warn", proof_uploaded: "badge-warn",
  awaiting_payment: "badge-warn", new: "badge-info", in_review: "badge-warn", waiting_user: "badge-warn",
  rejected: "badge-danger", suspended: "badge-danger", cancelled: "badge-danger", escalated: "badge-danger",
  draft: "badge", archived: "badge", expired: "badge", closed: "badge", open: "badge-info",
};
export function badgeClass(key?: string | null) {
  return BADGE_CLASS[key ?? ""] ?? "badge";
}
