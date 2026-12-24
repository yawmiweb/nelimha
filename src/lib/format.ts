const dateFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo",
});
const dateTimeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo",
});

/**
 * تنضيف مخرجات Intl: مسافة واحدة بين كل كلمة، ومسافة بين الشهر والسنة
 * وبين الرقم والكلمة (ar-EG أحيانًا بيلزقهم). أي تاريخ في المنصة بيمر من هنا.
 */
export function tidyDate(v: string) {
  return v
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    // الفاصلة اللي Intl بيحطها بين التاريخ والوقت («18 ديسمبر، 01:53 ص») بتتشال،
    // عشان التاريخ يبقى بصيغة واحدة في المنصة كلها: «18 ديسمبر 01:53 ص».
    .replace(/\u060C/g, " ")
    .replace(/\s+/g, " ")
    .replace(/([\u0621-\u064A])([\u0660-\u0669\u06F0-\u06F9\d])/g, "$1 $2")
    .replace(/([\u0660-\u0669\u06F0-\u06F9\d])([\u0621-\u064A])/g, "$1 $2")
    .trim();
}
const timeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo",
});
/** الساعة بس، بتوقيت مصر، عشان الرقم يبقى واحد في كل الصفحات. */
const clockFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  hour: "2-digit", minute: "2-digit", timeZone: "UTC",
});
/**
 * الدالة الوحيدة لعرض الوقت في المنصة: بتاخد إما موعد كامل (ISO)
 * وإما وقت مخزّن "HH:MM" من الجدول، وترجّع «06:00 م»، مفيش 24 ساعة في الواجهة.
 */
export function formatTime(value?: string | null) {
  if (!value) return "غير محدد";
  const hhmm = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (hhmm) {
    const d = new Date(Date.UTC(2026, 0, 1, Number(hhmm[1]), Number(hhmm[2])));
    return keep(tidyDate(clockFmt.format(d)));
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "غير محدد";
  return keep(tidyDate(timeFmt.format(d)));
}
export const fmtTime = formatTime;

/** أوقات الاختيار في المنصة كلها: كل نص ساعة من 00:00 لـ 23:30. */
export const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export function fmtTimeIso(iso?: string | null) {
  if (!iso) return "غير محدد";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "غير محدد";
  return keep(tidyDate(timeFmt.format(d)));
}
export function fmtDate(iso?: string | null) {
  if (!iso) return "غير محدد";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "غير محدد";
  return keep(tidyDate(dateFmt.format(d)));
}
export function fmtDateTime(iso?: string | null) {
  if (!iso) return "غير محدد";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "غير محدد";
  return keep(tidyDate(dateTimeFmt.format(d)));
}
export function fmtRelative(iso?: string | null) {
  if (!iso) return "غير محدد";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "الآن";
  // الجمع العربي الصحيح للوقت النسبي: «قبل 3 أيام» مش «قبل 3 يوم».
  const rel = (n: number, one: string, two: string, few: string, many: string) => {
    const r = Math.abs(n) % 100;
    if (n === 1) return one;
    if (n === 2) return two;
    if (r >= 3 && r <= 10) return `${ar(n)} ${few}`;
    return `${ar(n)} ${many}`;
  };
  if (m < 60) return `قبل ${rel(m, "دقيقة", "دقيقتين", "دقائق", "دقيقة")}`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${rel(h, "ساعة", "ساعتين", "ساعات", "ساعة")}`;
  const d = Math.round(h / 24);
  if (d < 30) return `قبل ${rel(d, "يوم", "يومين", "أيام", "يومًا")}`;
  return fmtDate(iso);
}
export function money(cents: number) {
  const egp = Math.round(cents / 100);
  // الرقم الأول ثم العملة. مفيش عزل: في سياق RTL الرقم بيقع على اليمين
  // والعملة على شماله، فالقراءة تبقى «200 ج.م».
  // عزل اتجاه صريح (RLI…PDI) عشان الرقم يقع على اليمين والعملة على شماله في أي مكان،
  // مهما كان اتجاه العنصر الأب. كل سعر في المنصة بيعدي من هنا.
  return `\u2067\u2066${egp.toLocaleString("en-US")}\u2069\u2002ج.م\u2069`;
}

/** مبلغ بالجنيه من رقم بالجنيه (مش سنتات)، نفس عزل money()، فالقراءة «190 ج.م» في أي اتجاه. */
/** الرقم بصيغة واحدة في المنصة كلها: فاصل ألوف واحد، والسالب علامته شمال الرقم. */
export function moneyText(pounds: number) {
  const rounded = Math.round(pounds * 100) / 100;
  const sign = rounded < 0 ? "-" : "";
  // من غير فاصل ألوف: الأرقام في المنصة كلها تتقري بنفس الشكل (1200 ج.م).
  const abs = Math.abs(rounded);
  const body = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/\.?0+$/, "");
  // \u2066 = LTR isolate حوالين الرقم بس: الإشارة السالبة تفضل على شمال الأرقام،
  // والوحدة تقع على شمال الرقم في السياق العربي، فالقراءة تبقى «-1725 ج.م».
  return `\u2066${sign}${body}\u2069\u2002ج.م`;
}

export function poundsText(pounds: number) {
  // \u2066 = LTR isolate: بيخلي العلامة والرقم والوحدة قطعة واحدة مايتبدلش ترتيبها في نص عربي.
  return `\u2066${moneyText(pounds)}\u2069`;
}

/** «2026 / 2027»، ترتيب واحد للسنة الدراسية في كل مكان. */
export function yearRange(label?: string | null) {
  if (!label) return "";
  return `\u2066${String(label).replace(/\s*\/\s*/g, " / ")}\u2069`;
}
/**
 * الأرقام في المنصة كلها لاتينية 0123456789، قرار يوسف (17 ديسمبر 2026).
 * num() هي المصدر الوحيد لأي رقم بيتعرض، والخط بيستخدم أرقام بعرض ثابت.
 */
export function num(n: number | string) {
  return String(n);
}
/** اسم قديم لـ num، نفس المخرج اللاتيني. */
export function ar(n: number | string) {
  return num(n);
}

/**
 * درجة السؤال بالعربي: «0 من 1 درجة» بدل الكسر «0 / 1».
 * الشرطة المائلة في وسط نص عربي بتتقلب في العرض، فالدرجة بتتكتب بكلمة «من».
 */
export function degreeText(awarded: number | string | null | undefined, total: number | string | null | undefined, unit = true) {
  const a = ar(Math.round(Number(awarded ?? 0)));
  const t = ar(Math.round(Number(total ?? 0)));
  return unit ? `${a} من ${t} درجة` : `${a} من ${t}`;
}

export function pct(n: number) {
  // «15%»، رقم لاتيني ثم علامة النسبة، معزولين LTR عشان مايتقلبوش في نص عربي.
  return `\u2066${num(Math.round(n))}%\u2069`;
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
  teacher: "دعم المدرس", academy: "دعم الفريلانسر", student: "طالب", parent: "ولي أمر",
  admin: "إدارة", support: "دعم", teacher_team: "فريق المدرس", global: "عام",
};
/** العنوان من غير كلمة النوع، لما البادج جنبه بيقول نفس الكلمة */
export function stripKindPrefix(title?: string | null, kindLabel?: string | null) {
  const t = (title ?? "").trim();
  const k = (kindLabel ?? "").trim();
  if (k && t.startsWith(k)) return t.slice(k.length).replace(/^[\s،:.\-]+/, "");
  return t;
}

export function label(key?: string | null) {
  if (!key) return "غير محدد";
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

/**
 * صيغ العدّ العربي: 1 كورس، 2 كورسان، 3 إلى 10 كورسات، 11+ كورسًا.
 * أي صفحة بتعدّ حاجة تستخدم countN، مفيش أرقام ملزوقة في النص.
 */
export type CountForms = { one: string; two: string; few: string; many: string; unitOne?: string; unitTwo?: string };

export const COUNTED = {
  course: { one: "كورس", two: "كورسان", few: "كورسات", many: "كورسًا", unitOne: "كورس واحد" },
  student: { one: "طالب", two: "طالبان", few: "طلاب", many: "طالبًا", unitOne: "طالب واحد" },
  teacher: { one: "مدرس", two: "مدرسان", few: "مدرسين", many: "مدرسًا", unitOne: "مدرس واحد" },
  lecture: { one: "محاضرة", two: "محاضرتان", few: "محاضرات", many: "محاضرة", unitOne: "محاضرة واحدة" },
  lesson: { one: "درس", two: "درسان", few: "دروس", many: "درسًا", unitOne: "درس واحد" },
  question: { one: "سؤال", two: "سؤالان", few: "أسئلة", many: "سؤالًا", unitOne: "سؤال واحد", unitTwo: "سؤالان" },
  assessment: { one: "تقييم", two: "تقييمان", few: "تقييمات", many: "تقييمًا", unitOne: "تقييم واحد", unitTwo: "تقييمان" },
  degree: { one: "درجة", two: "درجتان", few: "درجات", many: "درجة", unitOne: "درجة واحدة" },
  point: { one: "نقطة", two: "نقطتان", few: "نقاط", many: "نقطة", unitOne: "نقطة واحدة" },
  book: { one: "كتاب", two: "كتابان", few: "كتب", many: "كتابًا", unitOne: "كتاب واحد" },
  order: { one: "طلب", two: "طلبان", few: "طلبات", many: "طلبًا", unitOne: "طلب واحد", unitTwo: "طلبان" },
  reply: { one: "رد", two: "ردّان", few: "ردود", many: "ردًا", unitOne: "رد واحد", unitTwo: "ردّان" },
  offer: { one: "عرض", two: "عرضان", few: "عروض", many: "عرضًا", unitOne: "عرض واحد", unitTwo: "عرضان" },
  file: { one: "ملف", two: "ملفان", few: "ملفات", many: "ملفًا", unitOne: "ملف واحد" },
  ticket: { one: "تذكرة", two: "تذكرتان", few: "تذاكر", many: "تذكرة", unitOne: "تذكرة واحدة", unitTwo: "تذكرتان" },
  message: { one: "رسالة", two: "رسالتان", few: "رسائل", many: "رسالة", unitOne: "رسالة واحدة", unitTwo: "رسالتان" },
  group: { one: "مجموعة", two: "مجموعتان", few: "مجموعات", many: "مجموعة", unitOne: "مجموعة واحدة", unitTwo: "مجموعتان" },
  day: { one: "يوم", two: "يومان", few: "أيام", many: "يومًا", unitOne: "يوم واحد" },
  minute: { one: "دقيقة", two: "دقيقتان", few: "دقائق", many: "دقيقة", unitOne: "دقيقة واحدة" },
  hour: { one: "ساعة", two: "ساعتان", few: "ساعات", many: "ساعة", unitOne: "ساعة واحدة" },
  attempt: { one: "محاولة", two: "محاولتان", few: "محاولات", many: "محاولة", unitOne: "محاولة واحدة", unitTwo: "محاولتان" },
  task: { one: "مهمة", two: "مهمتان", few: "مهام", many: "مهمة", unitOne: "مهمة واحدة", unitTwo: "مهمتان" },
  section: { one: "قسم", two: "قسمان", few: "أقسام", many: "قسمًا", unitOne: "قسم واحد" },
  element: { one: "عنصر", two: "عنصران", few: "عناصر", many: "عنصرًا", unitOne: "عنصر واحد" },
  notice: { one: "إشعار", two: "إشعاران", few: "إشعارات", many: "إشعارًا", unitOne: "إشعار واحد" },
  page: { one: "صفحة", two: "صفحتان", few: "صفحات", many: "صفحة", unitOne: "صفحة واحدة" },
  user: { one: "مستخدم", two: "مستخدمان", few: "مستخدمين", many: "مستخدمًا", unitOne: "مستخدم واحد" },
  subscription: { one: "اشتراك", two: "اشتراكان", few: "اشتراكات", many: "اشتراكًا", unitOne: "اشتراك واحد", unitTwo: "اشتراكان" },
  homework: { one: "واجب", two: "واجبان", few: "واجبات", many: "واجبًا", unitOne: "واجب واحد" },
  second: { one: "ثانية", two: "ثانيتان", few: "ثواني", many: "ثانية", unitOne: "ثانية واحدة" },
  link: { one: "طلب ربط", two: "طلبا ربط", few: "طلبات ربط", many: "طلب ربط", unitOne: "طلب ربط واحد", unitTwo: "طلبا ربط" },
  unit: { one: "وحدة", two: "وحدتان", few: "وحدات", many: "وحدة", unitOne: "وحدة واحدة" },
  charge: { one: "بند", two: "بندان", few: "بنود", many: "بندًا", unitOne: "بند واحد", unitTwo: "بندان" },
  code: { one: "كود", two: "كودان", few: "أكواد", many: "كودًا", unitOne: "كود واحد" },
  seat: { one: "كرسي", two: "كرسيان", few: "كراسي", many: "كرسيًا", unitOne: "كرسي واحد", unitTwo: "كرسيان" },
  operation: { one: "عملية", two: "عمليتان", few: "عمليات", many: "عملية", unitOne: "عملية واحدة", unitTwo: "عمليتان" },
  decision: { one: "قرار", two: "قراران", few: "قرارات", many: "قرارًا", unitOne: "قرار واحد", unitTwo: "قراران" },
} as const satisfies Record<string, CountForms>;

/**
 * «آخر 30 يوم» كوحدة واحدة: مسافات مش كاسرة (NBSP) عشان الفترة ما تتقسمش
 * في نص لابل الكارت على الموبايل. القسمة تبقى قبل الفترة كلها، مش جواها.
 */
export function keep(text: string) {
  return String(text).replace(/ /g, "\u00a0");
}

/** «3 كورسات»، الرقم وصيغته الصح في نص واحد. */
export function count(n: number, forms: CountForms) {
  const r = Math.abs(n) % 100;
  // المثنى بييجي من غير رقم: «سؤالان»، مش «2 سؤالان».
  if (r === 2) return forms.two;
  // والواحد كمان: «طلب واحد»، مش «1 طلب». مفيش رقم ملزوق باسم مفرد.
  if (r === 1 && forms.unitOne) return forms.unitOne;
  const form = r === 1 || r === 0 ? forms.one
    : r <= 10 ? forms.few
    : forms.many;
  return `${ar(n)} ${form}`;
}
export function countN(n: number, noun: keyof typeof COUNTED) {
  return count(n, COUNTED[noun]);
}

/** نفس قاعدة count، بس من غير رقم لما العربية بتستغنى عنه: «سؤال واحد»، «سؤالان»، «4 أسئلة»، «11 سؤالًا». */
/** أرقام عربية-هندية جوه نص كتبه المستخدم (نبذة، مواعيد دعم، موضوع محادثة) بتتعرض لاتينية زي باقي المنصة. */
export function latinDigits(value: unknown) {
  const east = "٠١٢٣٤٥٦٧٨٩";
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  return String(value ?? "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => {
    const i = east.indexOf(d);
    return String(i >= 0 ? i : persian.indexOf(d));
  });
}

export function countPhrase(n: number, noun: keyof typeof COUNTED) {
  const f = COUNTED[noun] as CountForms & { unitOne?: string; unitTwo?: string };
  const r = Math.abs(n) % 100;
  if (n === 1) return f.unitOne ?? `${ar(n)} ${f.one}`;
  if (n === 2) return f.unitTwo ?? `${ar(n)} ${f.two}`;
  if (r >= 3 && r <= 10) return `${ar(n)} ${f.few}`;
  return `${ar(n)} ${f.many}`;
}

/** الصفة اللي بتوافق العدد: «محتاج» / «محتاجان» / «محتاجة» / «محتاج». */
export function agree(n: number, forms: CountForms) {
  const r = Math.abs(n) % 100;
  if (r === 1) return forms.one;
  if (r === 2) return forms.two;
  if (r <= 10) return forms.few;
  return forms.many;
}

/**
 * خصم بنسبة مئوية بس، والسعر بيتحسب. التقريب لتحت لعدد صحيح من الجنيهات
 * عشان الطالب ما يدفعش أكتر من النسبة، والمعروض هو اللي بيتحاسب عليه.
 * 0% = مفيش خصم. النسبة محصورة لحد 99 (100% = مجاني وله مساره).
 */
export function discountedPrice(cents: number, pct?: number | null) {
  const base = Math.max(0, Math.round(Number(cents ?? 0) / 100));
  const p = Math.min(99, Math.max(0, Math.round(Number(pct ?? 0))));
  if (!p || base === 0) return { base, final: base, pct: 0, hasDiscount: false };
  const final = Math.max(0, Math.floor((base * (100 - p)) / 100));
  return { base, final, pct: p, hasDiscount: final < base };
}

/**
 * الاسم القصير للصف، للرؤوس والكروت الضيقة بس.
 * «الصف الثالث الثانوي (الثانوية العامة)» → «الثالث الثانوي».
 * الاسم الكامل بيفضل في البروفايل والفلاتر وصفحات الإدارة.
 */
/**
 * اسم الصف من غير التكرار بين القوسين: «الصف الثالث الثانوي (الثانوية العامة)»
 * → «الصف الثالث الثانوي». القوسين بيكرروا نفس المعنى في سطر واحد.
 */
export function plainGrade(name?: string | null) {
  return String(name ?? "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * بادج الصف: شكل واحد في المنصة كلها، «الصف الثالث الثانوي».
 * ممنوع أي شاشة تعرض اسم الصف بصيغة تانية (shortGrade شكل تاني).
 */
export function gradeBadge(name?: string | null) {
  const plain = plainGrade(name);
  return plain || shortGrade(name);
}

export function shortGrade(name?: string | null) {
  if (!name) return "";
  return String(name)
    .replace(/\([^)]*\)/g, " ")
    .replace(/^\s*الصف\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** مفتاح الاختيار بحرفه العربي، مصدر واحد لكل مكان بيعرض مفتاح (شاشة الحل، التصحيح، التحليل). */
const KEY_LETTERS = ["a", "b", "c", "d", "e", "f"];
const KEY_ARABIC = ["أ", "ب", "ج", "د", "هـ", "و"];
export function keyAr(key: string | null | undefined): string {
  const k = String(key ?? "").trim().toLowerCase();
  if (k === "manual") return "تصحيح يدوي";
  const i = KEY_LETTERS.indexOf(k);
  if (i >= 0) return KEY_ARABIC[i];
  // مفتاح ممكن يكون حرف كبير أو رقم
  const j = KEY_ARABIC.indexOf(String(key ?? "").trim());
  return j >= 0 ? KEY_ARABIC[j] : String(key ?? "");
}

/** المسافة اللي قبل الفاصلة العربية أو علامة الاستفهام بتتشال: « ، » تبقى «، ». */
export function tidyAr(text: string | null | undefined) {
  // الأرقام العربية-الهندية اللي جوه نص المستخدم بتتعرض لاتينية زي باقي المنصة.
  return latinDigits(text).replace(/\s+([،؛؟])/g, "$1").replace(/\s{2,}/g, " ");
}
