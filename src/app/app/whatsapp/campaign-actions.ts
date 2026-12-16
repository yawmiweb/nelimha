"use server";
import { requireUser } from "@/lib/access";
import { buildCampaign, recordSend, savePreset, listPresets, type CampaignConfig } from "@/lib/wa-campaign";
import { run, get, nowIso } from "@/lib/db";

function ownerKind(user: any): "admin" | "academy" | "teacher" | null {
  const roles = (user.roles ?? []).map((r: any) => r.role);
  if (roles.includes("admin")) return "admin";
  if (roles.includes("academy")) return "academy";
  if (roles.includes("teacher")) return "teacher";
  return null;
}

export async function loadListAction(cfg: CampaignConfig) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return { rows: [], error: "الحساب ده مش مدرس ولا أكاديمية ولا إدارة." };
  if (!cfg?.course_id) return { rows: [], error: "اختار الكورس الأول." };
  const rows = buildCampaign(user.id, kind, cfg);
  return { rows, error: null };
}

export async function markSentAction(args: { campaignId: string; studentId: string; targetKind: string; phone: string | null; body: string }) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return { ok: false };
  const cid = args.campaignId && args.campaignId !== "preview" ? args.campaignId : null;
  if (!cid) return { ok: false, error: "الحملة لازم تتسجل الأول." };
  recordSend(cid, args.studentId, args.targetKind, args.phone, args.body);
  return { ok: true };
}

export async function savePresetAction(name: string, filters: any) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return { ok: false, presets: [] };
  if (!String(name ?? "").trim()) return { ok: false, presets: listPresets(user.id) };
  savePreset(user.id, String(name).trim(), filters ?? {});
  return { ok: true, presets: listPresets(user.id) };
}

export async function setNoteAction(token: string, note: string) {
  await requireUser("/app");
  run(`UPDATE wa_report_tokens SET note = ? WHERE token = ?`, String(note ?? "").slice(0, 1200), token);
  return { ok: true };
}

export async function ensureCampaignAction(cfg: CampaignConfig & { title?: string }) {
  const user = await requireUser("/app");
  const kind = ownerKind(user);
  if (!kind) return { ok: false, campaignId: null };
  const { saveCampaign } = await import("@/lib/wa-campaign");
  const cid = saveCampaign(user.id, cfg);
  return { ok: true, campaignId: cid };
}
