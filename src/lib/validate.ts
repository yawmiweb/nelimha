/** تحقق بسيط من مدخلات النماذج، رسائل عربية واضحة بدون أي اعتماد خارجي. */
export type FieldError = { field: string; message: string };

const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export function checkCourse(fd: FormData): FieldError[] {
  const errors: FieldError[] = [];
  const title = str(fd.get("title"));
  if (!title) errors.push({ field: "title", message: "اكتب اسم الكورس." });
  else if (title.length < 3) errors.push({ field: "title", message: "اسم الكورس قصير، 3 حروف على الأقل." });
  else if (title.length > 120) errors.push({ field: "title", message: "اسم الكورس طويل، 120 حرف كحد أقصى." });

  const description = str(fd.get("description"));
  if (description.length > 600) errors.push({ field: "description", message: "الوصف طويل، 600 حرف كحد أقصى." });

  const priceRaw = str(fd.get("price"));
  const price = Number(priceRaw || 0);
  if (!Number.isFinite(price) || price < 0) errors.push({ field: "price", message: "اكتب سعر صحيح، صفر أو أكتر." });
  else if (price > 100000) errors.push({ field: "price", message: "السعر كبير جدًا، راجع الرقم." });

  const pricingType = str(fd.get("pricing_type")) || "one_time";
  if (pricingType === "free" && price > 0) errors.push({ field: "price", message: "الكورس مجاني، سيب السعر صفر." });

  return errors;
}

export function firstError(errors: FieldError[]): { error?: string; field?: string } {
  if (!errors.length) return {};
  return { error: errors[0].message, field: errors[0].field };
}

/** ===== قواعد الحقول المشتركة بين المتصفح والسيرفر ===== */

const AR_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

/** بيحوّل الأرقام العربية/الفارسية لأرقام إنجليزية. */
export function normalizeDigits(input: string): string {
  return String(input ?? "").replace(AR_DIGITS, (d) => {
    const code = d.charCodeAt(0);
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - base);
  });
}

/** بيشيل المسافات والشرطات والأقواس ويحوّل +20 / 0020 لصيغة 01. */
export function normalizePhone(input: string): string {
  let v = normalizeDigits(input).replace(/[\s\-()._]/g, "");
  if (v.startsWith("0020")) v = "0" + v.slice(4);
  else if (v.startsWith("+20")) v = "0" + v.slice(3);
  else if (v.startsWith("20") && v.length === 12) v = "0" + v.slice(2);
  return v;
}

export const PHONE_RE = /^01[0125][0-9]{8}$/;
/** اسم الدخول: حروف إنجليزي وأرقام و . _ - من 3 لـ 32 حرف. */
export const USERNAME_RE = /^[a-z0-9._-]{3,32}$/i;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function phoneError(raw: string, label = "رقم الموبايل"): string | null {
  const v = normalizePhone(raw);
  if (!v) return `اكتب ${label}.`;
  if (/[^0-9]/.test(v)) return "رقم الموبايل أرقام بس، من غير حروف.";
  if (v.length !== 11) return "رقم الموبايل لازم يكون 11 رقم.";
  if (!v.startsWith("01")) return "رقم الموبايل لازم يبدأ بـ 01.";
  if (!"0125".includes(v[2])) return "بعد 01 لازم يكون 0 أو 1 أو 2 أو 5: 010 أو 011 أو 012 أو 015.";
  return null;
}

export function emailError(raw: string): string | null {
  const v = String(raw ?? "").trim();
  if (!v) return null; // اختياري
  return EMAIL_RE.test(v) ? null : "اكتب بريد إلكتروني صحيح، زي name@example.com.";
}

export function nameError(raw: string): string | null {
  const v = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!v) return "اكتب الاسم.";
  if (v.split(" ").length < 4) return "اكتب الاسم رباعي: أربع كلمات على الأقل زي ما هو في شهادة الميلاد.";
  return null;
}

export function passwordError(raw: string): string | null {
  const v = String(raw ?? "");
  if (!v) return "اكتب كلمة المرور.";
  if (v.length < 8) return "كلمة المرور لازم تكون 8 أحرف على الأقل.";
  return null;
}

export function requiredError(raw: string, label: string): string | null {
  return String(raw ?? "").trim() ? null : `اكتب ${label}.`;
}

/** بيحدد رسالة الحقل من اسمه. القيمة اللي مش معروفة بترجع null. */
export function fieldError(
  name: string,
  value: string,
  values: Record<string, string> = {}
): string | null {
  switch (name) {
    case "full_name":
      return nameError(value);
    case "phone":
      return phoneError(value);
    case "guardian_phone":
      // رسالة الحقل بتقول أنهي رقم ناقص، مش نفس نص رقم الطالب.
      return phoneError(value, "رقم موبايل ولي الأمر");
    case "identifier": {
      const v = String(value ?? "").trim();
      if (!v) return "اكتب رقم الموبايل أو البريد الإلكتروني أو اسم الدخول.";
      if (v.includes("@")) return emailError(v);
      // اسم الدخول (يوزر) لحسابات الفريق والإدارة: حروف إنجليزي وأرقام ورموز بسيطة.
      if (USERNAME_RE.test(v) && !PHONE_RE.test(normalizePhone(v))) return null;
      return phoneError(v);
    }
    case "email":
      return emailError(value);
    case "password":
      return passwordError(value);
    case "password_confirm":
      if (!String(value ?? "")) return "أكد كلمة المرور.";
      return value === values.password ? null : "كلمة المرور وتأكيدها مش متطابقين.";
    case "display_name":
      return requiredError(value, "الاسم الظاهر للطلاب");
    case "specialty":
      return requiredError(value, "التخصص");
    case "country":
      return requiredError(value, "البلد");
    case "bio":
      return requiredError(value, "نبذة قصيرة");
    case "academy_name":
      return requiredError(value, "اسم الأكاديمية");
    default:
      return null;
  }
}
