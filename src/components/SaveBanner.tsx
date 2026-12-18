import { Alert } from "./ui";

/**
 * شريط حالة الحفظ. `saved=0` معناها إن العملية عدّت من غير ما يتغيّر أي صف،
 * ودي لازم تبان للمستخدم بدل «تم الحفظ».
 */
export function SaveBanner({ saved }: { saved?: string | null }) {
  if (!saved) return null;
  if (saved === "0") {
    return <div style={{ marginBottom: 14 }}><Alert tone="warn">مفيش تغيير اتحفظ — راجع البيانات وجرّب تاني.</Alert></div>;
  }
  const text = saved === "1" ? "تم الحفظ." : saved;
  return <div style={{ marginBottom: 14 }}><Alert tone="success">{text}</Alert></div>;
}
