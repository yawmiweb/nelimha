"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea } from "@/lib/access";
import { createGroup, deleteGroup, updateGroup } from "@/lib/wa-outreach";
import { canUse } from "@/lib/wa-service";

const BACK = "/app/teacher/groups";

/**
 * إدارة جروبات الطلاب من صفحتها: نفس دوال الرسايل (createGroup/updateGroup/deleteGroup)
 * عشان المجموعة تفضل واحدة في النظام كله، مش نسخة تانية.
 */
export async function saveGroupAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  if (!canUse(user.id, "groups")) {
    redirect(`${BACK}?error=` + encodeURIComponent("الجروبات في مستوى الاحتراف. رقّي مستواك من صفحة المساحة والرسائل."));
  }
  const name = String(formData.get("groupName") ?? "").trim();
  const groupId = String(formData.get("groupId") ?? "");
  const students = formData.getAll("students").map(String);
  const res = groupId ? updateGroup(user.id, groupId, name, students) : createGroup(user.id, name, students);
  revalidatePath(BACK);
  if (!res.ok) redirect(`${BACK}?error=` + encodeURIComponent(res.error));
  redirect(`${BACK}?saved=${encodeURIComponent(name)}`);
}

export async function deleteGroupFromPageAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const groupId = String(formData.get("groupId") ?? "");
  if (groupId) deleteGroup(user.id, groupId);
  revalidatePath(BACK);
  redirect(`${BACK}?saved=deleted`);
}
