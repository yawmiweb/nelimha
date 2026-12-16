"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { createAnnouncement, markSeen, type FreqMode } from "@/lib/announcements";
import { run, get } from "@/lib/db";

function ownerKindFor(user: any) {
  const roles = user.roles.map((r: any) => r.role);
  if (roles.includes("admin")) return "admin";
  if (roles.includes("academy")) return "academy";
  if (roles.includes("teacher")) return "teacher";
  return null;
}

export async function createAnnouncementAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKindFor(user);
  if (!kind) return;

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title || !body) return;

  const placement = kind === "admin" ? String(formData.get("placement") ?? "in") : "in";
  const roles = formData.getAll("audience").map(String).filter(Boolean);
  const systems = formData.getAll("system").map(String).filter(Boolean);
  const grades = formData.getAll("grade").map(String).filter(Boolean);
  const courses = kind === "admin" ? [] : formData.getAll("course").map(String).filter(Boolean);
  const freqMode = String(formData.get("freq_mode") ?? "once") as FreqMode;
  const freqN = Number(formData.get("freq_n") ?? 1) || 1;
  const startsAt = String(formData.get("starts_at") ?? "") || null;
  const endsAt = String(formData.get("ends_at") ?? "") || null;

  createAnnouncement({
    ownerId: user.id,
    ownerKind: kind,
    title,
    body,
    styleKey: String(formData.get("style_key") ?? "glow"),
    placement,
    audience: { roles, systems, grades },
    courses,
    freqMode,
    freqN,
    startsAt,
    endsAt,
  });

  revalidatePath("/app/announcements");
  revalidatePath(`/app/${kind}/announcements`);
  revalidatePath("/app");
}

export async function toggleAnnouncementAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKindFor(user);
  if (!kind) return;
  const aid = String(formData.get("id") ?? "");
  if (!aid) return;
  const row = get<any>(`SELECT owner_user_id, is_active FROM announcements WHERE id = ?`, aid);
  if (!row || row.owner_user_id !== user.id) return;
  run(`UPDATE announcements SET is_active = ? WHERE id = ?`, row.is_active ? 0 : 1, aid);
  revalidatePath(`/app/${kind}/announcements`);
}

export async function deleteAnnouncementAction(formData: FormData) {
  const user = await requireUser("/app");
  const kind = ownerKindFor(user);
  if (!kind) return;
  const aid = String(formData.get("id") ?? "");
  if (!aid) return;
  const row = get<any>(`SELECT owner_user_id FROM announcements WHERE id = ?`, aid);
  if (!row || row.owner_user_id !== user.id) return;
  run(`DELETE FROM announcement_views WHERE announcement_id = ?`, aid);
  run(`DELETE FROM announcements WHERE id = ?`, aid);
  revalidatePath(`/app/${kind}/announcements`);
  revalidatePath("/app");
}

export async function markSeenAction(formData: FormData) {
  const user = await requireUser("/app");
  const aid = String(formData.get("id") ?? "");
  if (aid) markSeen(aid, user.id);
  revalidatePath("/app");
}
