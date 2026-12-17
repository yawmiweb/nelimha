/** أنواع الشجرة وثوابتها — الملف ده آمن للكلاينت، من غير أي وصول لقاعدة البيانات. */
export type NodeKind = "folder" | "video" | "file" | "assignment" | "exam" | "text";

export interface TreeNode {
  id: string;
  course_id: string;
  parent_id: string | null;
  kind: NodeKind;
  title: string;
  position: number;
  payload_json: string;
  media_asset_id: string | null;
  assessment_id: string | null;
  unlock_rule_id: string | null;
  description: string | null;
  gate_after: number | null;
  lock_on: string | null;
  lock_ref: string | null;
  is_published: number;
  legacy_type: string | null;
  original_name?: string | null;
  byte_size?: number | null;
  page_count?: number | null;
  q_count?: number | null;
}

export const NODE_KINDS: [NodeKind, string][] = [
  ["folder", "مجلد"],
  ["video", "فيديو"],
  ["file", "ملف"],
  ["assignment", "واجب"],
  ["exam", "امتحان"],
  ["text", "نص"],
];

export const KIND_LABEL: Record<string, string> = Object.fromEntries(NODE_KINDS);

/** رابط فتح العنصر للطالب. */
export function leafHref(node: TreeNode, courseId: string) {
  if ((node.kind === "assignment" || node.kind === "exam") && node.assessment_id) {
    return `/app/student/assessments/${node.assessment_id}`;
  }
  return `/app/student/courses/${courseId}/node/${node.id}`;
}

/** الفعل اللي على الطالب في آخر السطر، حسب نوع العنصر. */
/** شرح قصير لكل نوع، بيظهر في شيت الإضافة. */
export const KIND_HINT: Record<string, string> = {
  folder: "مجلد بيشيل أي نوع جواه، وممكن تجوّه مجلد تاني",
  video: "فيديو من يوتيوب أو ملف فيديو بيشتغل في مشغلنا",
  file: "ملف PDF أو صورة بتتعرض في قارئنا",
  assignment: "واجب بأسئلة، وتقدر تقفل اللي بعده لحد التسليم",
  exam: "امتحان بوقت ودرجات",
  text: "نص مكتوب يظهر للطالب زي ما هو",
};

export const LEAF_ACTION: Record<string, string> = {
  video: "مشاهدة",
  file: "فتح الملف",
  assignment: "تسليم",
  exam: "امتحن",
  text: "قراءة",
};
