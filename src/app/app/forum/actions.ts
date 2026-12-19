"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTeacherArea, requireUser, getCourseRow } from "@/lib/access";
import { createReply, createTopic, replyById, setTopicFlag, softDeleteReply, softDeleteTopic, studentCourseIds, teacherCourseIds, topicById } from "@/lib/forum";
import { audit } from "@/lib/system";
import { hasRole } from "@/lib/auth";

const BACK = "/app/forum";
const err = (back: string, m: string) => redirect(`${back}?error=` + encodeURIComponent(m));

/** الكورسات اللي للمستخدم حق يقرا منتدىها. */
async function allowedCourses(user: any): Promise<{ ids: string[]; canAnswer: boolean; teacherId: string | null }> {
  if (hasRole(user, "teacher") || hasRole(user, "teacher_team")) {
    const area = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
    return { ids: teacherCourseIds(area.id), canAnswer: true, teacherId: area.id };
  }
  return { ids: studentCourseIds(user.id), canAnswer: false, teacherId: null };
}

export async function createTopicAction(formData: FormData) {
  const user = await requireUser(BACK);
  const { ids, canAnswer } = await allowedCourses(user);
  const courseId = String(formData.get("courseId") ?? "");
  if (!ids.includes(courseId)) err(BACK, "الكورس ده مش من كورساتك.");
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 6) err(BACK, "اكتب سؤالك في عنوان واضح (6 حروف على الأقل).");
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 5) err(BACK, "اكتب تفاصيل السؤال.");
  const tid = createTopic(courseId, user.id, title, body);
  audit(user.id, "forum.topic_create", "forum_topics", tid, { courseId, byTeacher: canAnswer });
  revalidatePath(BACK);
  redirect(`${BACK}/${tid}`);
}

export async function replyAction(formData: FormData) {
  const user = await requireUser(BACK);
  const { ids } = await allowedCourses(user);
  const topicId = String(formData.get("topicId") ?? "");
  const topic = topicById(topicId);
  if (!topic || !ids.includes(String(topic.course_id))) err(BACK, "الموضوع مش متاح لك.");
  if (topic?.is_locked) err(`${BACK}/${topicId}`, "الموضوع مقفول، مفيش ردود جديدة.");
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 2) err(`${BACK}/${topicId}`, "اكتب ردك الأول.");
  const rid = createReply(topicId, user.id, body);
  audit(user.id, "forum.reply_create", "forum_replies", rid, { topicId });
  revalidatePath(`${BACK}/${topicId}`);
  redirect(`${BACK}/${topicId}?saved=1`);
}

export async function deleteTopicAction(formData: FormData) {
  const user = await requireUser(BACK);
  const { ids, canAnswer, teacherId } = await allowedCourses(user);
  const topicId = String(formData.get("topicId") ?? "");
  const topic = topicById(topicId);
  if (!topic || !ids.includes(String(topic.course_id))) err(BACK, "الموضوع مش متاح لك.");
  const isOwner = topic?.author_user_id === user.id;
  if (!isOwner && !canAnswer) err(BACK, "مش من حقك تحذف الموضوع ده.");
  if (canAnswer && !isOwner && teacherId && String(topic?.course_id) && !ids.includes(String(topic?.course_id))) err(BACK, "الموضوع مش في كورساتك.");
  softDeleteTopic(topicId);
  audit(user.id, "forum.topic_delete", "forum_topics", topicId, {});
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function deleteReplyAction(formData: FormData) {
  const user = await requireUser(BACK);
  const { ids, canAnswer } = await allowedCourses(user);
  const replyId = String(formData.get("replyId") ?? "");
  const reply = replyById(replyId);
  if (!reply) err(BACK, "الرد مش موجود.");
  const topic = topicById(String(reply?.topic_id));
  if (!topic || !ids.includes(String(topic.course_id))) err(BACK, "الموضوع مش متاح لك.");
  if (reply?.author_user_id !== user.id && !canAnswer) err(BACK, "مش من حقك تحذف الرد ده.");
  softDeleteReply(replyId);
  audit(user.id, "forum.reply_delete", "forum_replies", replyId, { topicId: reply?.topic_id });
  revalidatePath(`${BACK}/${reply?.topic_id}`);
  redirect(`${BACK}/${reply?.topic_id}?saved=1`);
}

export async function moderateTopicAction(formData: FormData) {
  const user = await requireTeacherArea(BACK, ["teacher", "teacher_team"]);
  const topicId = String(formData.get("topicId") ?? "");
  const flag = String(formData.get("flag") ?? "");
  const value = String(formData.get("value") ?? "") === "1";
  const topic = topicById(topicId);
  const mine = teacherCourseIds(user.id);
  if (!topic || !mine.includes(String(topic.course_id))) err(BACK, "الموضوع مش في كورساتك.");
  if (flag !== "is_pinned" && flag !== "is_locked") err(BACK, "إجراء مش معروف.");
  setTopicFlag(topicId, flag as "is_pinned" | "is_locked", value);
  audit(user.actorId, "forum.topic_moderate", "forum_topics", topicId, { flag, value });
  revalidatePath(`${BACK}/${topicId}`);
  redirect(`${BACK}/${topicId}?saved=1`);
}
