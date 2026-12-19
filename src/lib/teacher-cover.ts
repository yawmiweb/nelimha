import { get, run } from "@/lib/db";

/**
 * غلاف صفحة المدرس: صورة يرفعها من جهازه، مش واحدة من أشكال جاهزة.
 * العمود بيتأكد هنا كمان لأن سكربت المخطط مش دايمًا بينفّذ الـALTER الجديد.
 */
let ensured = false;
export function ensureCoverColumn() {
  if (ensured) return;
  try {
    run(`ALTER TABLE teacher_profiles ADD COLUMN cover_asset_id TEXT`);
  } catch {}
  ensured = true;
}

export function teacherCoverUrl(userId: string): string | null {
  ensureCoverColumn();
  const row = get<any>(`SELECT cover_asset_id FROM teacher_profiles WHERE user_id = ?`, userId);
  return row?.cover_asset_id ? `/api/files/${row.cover_asset_id}` : null;
}
