import { cookies } from "next/headers";

/**
 * رسايل خطأ الدخول والتسجيل بتتحفظ في كوكي قصير العمر بدل ما تتحط في الـURL.
 * السبب: النص كان بيبان في شريط العنوان وفي تاريخ المتصفح.
 */
export const AUTH_FLASH_COOKIE = "nelimha_auth_flash";

export interface AuthFlash {
  error?: string;
  errs?: Record<string, string>;
  id?: string;
  next?: string;
}

export async function setAuthFlash(payload: AuthFlash) {
  const jar = await cookies();
  jar.set(AUTH_FLASH_COOKIE, JSON.stringify(payload), {
    path: "/", maxAge: 120, httpOnly: false, sameSite: "lax",
  });
}

export async function readAuthFlash(): Promise<AuthFlash> {
  const jar = await cookies();
  const raw = jar.get(AUTH_FLASH_COOKIE)?.value;
  if (!raw) return {};
  try { return JSON.parse(decodeURIComponent(raw)) as AuthFlash; } catch { return {}; }
}
