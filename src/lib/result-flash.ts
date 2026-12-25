"use server";
import { cookies } from "next/headers";

/**
 * نتيجة أي أكشن بتتحفظ في كوكي قبل الـredirect، فالمستخدم بيهبط على شاشة
 * بتقول له حصل إيه، مش شاشة ساكتة. الكوكي عمره قصير وبيتمسح أول ما يتقري.
 */
const COOKIE = "nelimha_result";
export type ResultTone = "success" | "danger" | "warn" | "info";

export async function setResult(message: string, tone: ResultTone = "success") {
  const jar = await cookies();
  jar.set(COOKIE, JSON.stringify({ message, tone }), { path: "/", maxAge: 120, sameSite: "lax" });
}

export async function readResult(): Promise<{ message: string; tone: ResultTone } | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (!v?.message) return null;
    return { message: String(v.message), tone: (v.tone ?? "success") as ResultTone };
  } catch {
    return null;
  }
}

/** بيقرا النتيجة ويمسحها في نفس النداء، فالرسالة بتظهر مرة واحدة بس. */
export async function takeResult(): Promise<{ message: string; tone: ResultTone } | null> {
  const v = await readResult();
  if (v) {
    const jar = await cookies();
    jar.delete(COOKIE);
  }
  return v;
}

export async function clearResult() {
  const jar = await cookies();
  jar.delete(COOKIE);
}
