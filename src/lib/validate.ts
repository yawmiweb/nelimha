/** تحقق بسيط من مدخلات النماذج — رسائل عربية واضحة بدون أي اعتماد خارجي. */
export type FieldError = { field: string; message: string };

const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export function checkCourse(fd: FormData): FieldError[] {
  const errors: FieldError[] = [];
  const title = str(fd.get("title"));
  if (!title) errors.push({ field: "title", message: "اكتب اسم الكورس." });
  else if (title.length < 3) errors.push({ field: "title", message: "اسم الكورس قصير — ٣ حروف على الأقل." });
  else if (title.length > 120) errors.push({ field: "title", message: "اسم الكورس طويل — ١٢٠ حرف كحد أقصى." });

  const description = str(fd.get("description"));
  if (description.length > 600) errors.push({ field: "description", message: "الوصف طويل — ٦٠٠ حرف كحد أقصى." });

  const priceRaw = str(fd.get("price"));
  const price = Number(priceRaw || 0);
  if (!Number.isFinite(price) || price < 0) errors.push({ field: "price", message: "اكتب سعر صحيح، صفر أو أكتر." });
  else if (price > 100000) errors.push({ field: "price", message: "السعر كبير جدًا — راجع الرقم." });

  const pricingType = str(fd.get("pricing_type")) || "one_time";
  if (pricingType === "free" && price > 0) errors.push({ field: "price", message: "الكورس مجاني — سيب السعر صفر." });

  return errors;
}

export function firstError(errors: FieldError[]): { error?: string; field?: string } {
  if (!errors.length) return {};
  return { error: errors[0].message, field: errors[0].field };
}
