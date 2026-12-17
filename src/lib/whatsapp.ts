import { pct } from "./format";
/**
 * رسائل المتابعة على واتساب.
 * المتغيّرات بتتحسب لكل طالب وقت الإرسال، وأي قيمة ناقصة بترجع نص مفهوم
 * بدل ما تطلع للطالب أو لولي الأمر كأنها /اسم_المتغير.
 */

export interface WaVariable {
  key: string;
  label: string;
  sample: string;
}

export const WA_VARIABLES: WaVariable[] = [
  { key: "student_name", label: "اسم الطالب", sample: "يوسف" },
  { key: "course_name", label: "اسم الكورس", sample: "الرياضيات — التفاضل والتكامل" },
  { key: "lecture_name", label: "اسم المحاضرة", sample: "المحاضرة الخامسة عشرة" },
  { key: "lecture_date", label: "تاريخ المحاضرة", sample: "الخميس 18 ديسمبر" },
  { key: "last_exam", label: "آخر امتحان (الاسم والدرجة)", sample: "امتحان المحاضرة الرابعة — 7 من 10" },
  { key: "behind_lectures", label: "عدد المحاضرات المتأخرة", sample: "3 محاضرات" },
  { key: "missing_homework", label: "واجب مش مسلَّم", sample: "واجب المحاضرة الرابعة" },
  { key: "progress_percent", label: "نسبة التقدم", sample: pct(65) },
  { key: "report_30", label: "تقرير آخر 30 يوم", sample: "حضر 6 محاضرات من 8، ومتوسط الدرجات " + pct(72) },
  { key: "report_90", label: "تقرير آخر 90 يوم", sample: "حضر 17 محاضرة من 24، ومتوسط الدرجات " + pct(68) },
  { key: "teacher_name", label: "اسم المدرس", sample: "أ. محمود الشريف" },
  { key: "platform_name", label: "اسم المنصة", sample: "نِلِمّها" },
  { key: "guardian_name", label: "اسم ولي الأمر", sample: "سامي" },
  { key: "report_link", label: "لينك تقرير الطالب", sample: "https://nelimha.onrender.com/r/xxxx" },
];

/** بدائل مفهومة لما القيمة تكون مش موجودة */
const FALLBACKS: Record<string, string> = {
  student_name: "الطالب",
  course_name: "الكورس",
  lecture_name: "المحاضرة",
  lecture_date: "الموعد الجاي",
  last_exam: "لسه مفيش امتحان متصحح",
  behind_lectures: "مفيش تأخير",
  missing_homework: "مفيش واجب متأخر",
  progress_percent: pct(0),
  report_30: "مفيش بيانات كفاية لآخر 30 يوم",
  report_90: "مفيش بيانات كفاية لآخر 90 يوم",
  teacher_name: "المدرس",
  platform_name: "نِلِمّها",
  guardian_name: "حضرتك",
  report_link: "",
};

export function renderMessage(body: string, values: Record<string, string | null | undefined>): string {
  let text = String(body ?? "");
  // «فاضل لك مفيش تأخير في الكورس» جملة مكسورة: لما مفيش تأخير الجملة كلها بتتبدّل
  // بجملة واحدة مفهومة بدل ما المتغير يتحط جوه «فاضل لك».
  const behind = values.behind_lectures;
  if (behind === null || behind === undefined || String(behind).trim() === "") {
    text = text.replace(/فاضل لك\s*\{\{\s*behind_lectures\s*\}\}[^\n.]*\./g, "مفيش تأخير في الكورس 🎉.");
  }
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) => {
    const v = values[key];
    if (v !== null && v !== undefined && String(v).trim() !== "") return String(v);
    return FALLBACKS[key] ?? "";
  });
}

export const WA_TRIGGERS: { key: string; label: string }[] = [
  { key: "before_lecture", label: "قبل المحاضرة" },
  { key: "after_exam", label: "بعد الامتحان" },
  { key: "absence", label: "عند الغياب" },
  { key: "missed_homework", label: "واجب مش مسلَّم" },
  { key: "weekly", label: "تقرير أسبوعي" },
];

export const WA_RECIPIENTS: { key: string; label: string }[] = [
  { key: "student", label: "الطالب" },
  { key: "guardian", label: "ولي الأمر" },
  { key: "both", label: "الاتنين" },
];

/* قاعدة صارمة: ممنوع أي كود أو باسورد يتبعت في رسالة حرة */
const PASSCODE_RE = /(باسورد|باسوورد|كلمة\s*السر|كلمة\s*المرور|رمز\s*الدخول|كود\s*الدخول|otp|passcode|password|\b\d{4,6}\b\s*(هو|كود|رمز))/i;
export function passcodeRisk(body: string): boolean {
  return PASSCODE_RE.test(String(body ?? ""));
}
