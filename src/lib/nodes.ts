/**
 * شجرة محتوى المحاضرة: كل حاجة عقدة، قسم بيتفرّع لأي عمق، أو ورقة (فيديو/ملف/واجب/امتحان).
 * القفل بالترتيب بين الأشقاء: العقدة تفتح لما اللي قبلها في نفس الأب يخلص.
 */
import { all, get, id, nowIso, run } from "@/lib/db";
import { cleanTitle } from "@/lib/nodeTitle";
import { courseNodes, lockedIds, lockReason, lockCtxFor } from "@/lib/contentTree";

export { cleanTitle };

export type NodeType = "section" | "video" | "pdf" | "homework" | "exam" | "image" | "link" | "other";

export interface LNode {
  id: string; lecture_id: string; parent_id: string | null; position: number;
  title: string; type: NodeType; content_item_id: string | null; assessment_id: string | null;
  children: LNode[];
  done: boolean; locked: boolean; reason: string | null;
  meta: { duration_sec?: number | null; views?: number; watched_sec?: number };
}

const VIDEO_TYPES = ["video_youtube", "video_file"];

export function typeOfContent(itemType: string, assessmentKind?: string | null): NodeType {
  if (itemType === "assessment") return assessmentKind === "exam" ? "exam" : "homework";
  if (VIDEO_TYPES.includes(itemType)) return "video";
  if (itemType === "pdf" || itemType === "analysis_file") return "pdf";
  if (itemType === "image") return "image";
  if (itemType === "link") return "link";
  return "other";
}

/**
 * العناصر اللي اتضافت بعد ما الشجرة اتبنت: بنضمها في القراءة بس.
 * مفيش أي كتابة في الداتابيز هنا، الشجرة بتتقرأ في كل زيارة صفحة،
 * والقاعدة إن مفيش كتابة في مسار أول طلب.
 */
function mergeMissingRows(lectureId: string, rows: any[]) {
  const have = new Set(rows.map((r) => r.content_item_id).filter(Boolean));
  const items = all<any>(
    `SELECT ci.id, ci.type, ci.title, ci.assessment_id, ci.position,
            s.position AS s_pos, s.title AS s_title
       FROM content_items ci JOIN lecture_sections s ON s.id = ci.section_id
      WHERE s.lecture_id = ? AND ci.is_visible = 1 ORDER BY s.position, ci.position, ci.id`, lectureId);
  const out = rows.slice();
  for (const it of items) {
    if (have.has(it.id)) continue;
    const sectionNodes = out.filter((r) => (r.parent_id ?? null) === null && r.type === "section");
    const parent = sectionNodes.find((r) => Number(r.position) === Number(it.s_pos))
      ?? sectionNodes.find((r) => cleanTitle(r.title) === cleanTitle(it.s_title));
    const parentId = parent ? parent.id : null;
    const pos = out.filter((r) => (r.parent_id ?? null) === parentId)
      .reduce((m, r) => Math.max(m, Number(r.position) || 0), 0) + 1;
    const kind = it.assessment_id
      ? get<any>(`SELECT kind FROM assessments WHERE id = ?`, it.assessment_id)?.kind ?? null
      : null;
    out.push({
      id: `v-${it.id}`, lecture_id: lectureId, parent_id: parentId, position: pos,
      title: it.title || "بند", type: typeOfContent(it.type, kind), content_item_id: it.id,
      assessment_id: it.assessment_id ?? null, is_visible: 1, created_at: nowIso(),
    });
  }
  const haveAssess = new Set(out.map((r) => r.assessment_id).filter(Boolean));
  for (const a of all<any>(
    `SELECT id, title, kind FROM assessments WHERE lecture_id = ? AND status != 'archived' ORDER BY created_at`, lectureId)) {
    if (haveAssess.has(a.id)) continue;
    const pos = out.filter((r) => (r.parent_id ?? null) === null)
      .reduce((m, r) => Math.max(m, Number(r.position) || 0), 0) + 1;
    out.push({
      id: `v-${a.id}`, lecture_id: lectureId, parent_id: null, position: pos, title: a.title || "تقييم",
      type: a.kind === "exam" ? "exam" : "homework", content_item_id: null, assessment_id: a.id,
      is_visible: 1, created_at: nowIso(),
    });
  }
  return out;
}

/**
 * بند جديد بياخد عقدته في نفس اللحظة اللي المدرس بيضيفه فيها.
 * ده بيتنادى من أكشن المدرس، مش من مسار العرض.
 */
export function ensureItemNode(sectionId: string, itemId: string) {
  const s = get<any>(`SELECT s.*, l.id AS lecture_id FROM lecture_sections s
     JOIN lectures l ON l.id = s.lecture_id WHERE s.id = ?`, sectionId);
  if (!s) return;
  if (get<any>(`SELECT id FROM lecture_nodes WHERE content_item_id = ?`, itemId)) return;
  const it = get<any>(`SELECT * FROM content_items WHERE id = ?`, itemId);
  if (!it) return;
  const now = nowIso();
  let parent = get<any>(
    `SELECT id FROM lecture_nodes WHERE lecture_id = ? AND parent_id IS NULL AND type = 'section' AND position = ?`,
    s.lecture_id, Number(s.position ?? 0))
    ?? get<any>(
      `SELECT id FROM lecture_nodes WHERE lecture_id = ? AND parent_id IS NULL AND type = 'section' AND title = ?`,
      s.lecture_id, s.title);
  if (!parent) {
    const sid = id("nd");
    run(`INSERT INTO lecture_nodes (id, lecture_id, parent_id, position, title, type, is_visible, created_at)
         VALUES (?,?,NULL,?,?, 'section', 1, ?)`, sid, s.lecture_id, Number(s.position ?? 0), s.title || "قسم", now);
    parent = { id: sid };
  }
  const kind = it.assessment_id
    ? get<any>(`SELECT kind FROM assessments WHERE id = ?`, it.assessment_id)?.kind ?? null
    : null;
  const pos = (get<any>(`SELECT MAX(position) p FROM lecture_nodes WHERE lecture_id = ? AND parent_id = ?`,
    s.lecture_id, parent.id)?.p ?? -1) + 1;
  run(`INSERT INTO lecture_nodes (id, lecture_id, parent_id, position, title, type, content_item_id, assessment_id, is_visible, created_at)
       VALUES (?,?,?,?,?,?,?,?,1,?)`,
    id("nd"), s.lecture_id, parent.id, pos, it.title || "بند", typeOfContent(it.type, kind),
    it.id, it.assessment_id ?? null, now);
}

/** ترحيل مرة واحدة: الأقسام والبنود الموجودة بتتحول لعقد، ولو موجودة بالفعل مش بنكررها */
export function backfillNodes(lectureId: string) {
  const existing = get<any>(`SELECT COUNT(*) c FROM lecture_nodes WHERE lecture_id = ?`, lectureId);
  if (Number(existing?.c ?? 0) > 0) {
    // تنظيف ترقيم العناوين القديم مرة واحدة
    for (const r of all<any>(`SELECT id, title FROM lecture_nodes WHERE lecture_id = ?`, lectureId)) {
      const clean = cleanTitle(r.title);
      if (clean !== r.title) run(`UPDATE lecture_nodes SET title = ? WHERE id = ?`, clean, r.id);
    }
    return;
  }
  const now = nowIso();
  const sections = all<any>(
    `SELECT * FROM lecture_sections WHERE lecture_id = ? ORDER BY position, id`, lectureId);
  for (const s of sections) {
    const sid = id("nd");
    run(`INSERT INTO lecture_nodes (id, lecture_id, parent_id, position, title, type, is_visible, created_at)
         VALUES (?,?,NULL,?,?, 'section', 1, ?)`, sid, lectureId, Number(s.position ?? 0), s.title || "قسم", now);
    const items = all<any>(
      `SELECT * FROM content_items WHERE section_id = ? AND is_visible = 1 ORDER BY position, id`, s.id);
    let pos = 0;
    for (const it of items) {
      const kind = it.assessment_id
        ? get<any>(`SELECT kind FROM assessments WHERE id = ?`, it.assessment_id)?.kind ?? null
        : null;
      run(`INSERT INTO lecture_nodes (id, lecture_id, parent_id, position, title, type, content_item_id, assessment_id, is_visible, created_at)
           VALUES (?,?,?,?,?,?,?,?,1,?)`,
        id("nd"), lectureId, sid, pos++, it.title || "بند", typeOfContent(it.type, kind),
        it.id, it.assessment_id ?? null, now);
    }
  }
  // تقييمات مربوطة بالمحاضرة ومش جوه أي قسم
  const linked = all<any>(
    `SELECT a.id, a.title, a.kind FROM assessments a
      WHERE a.lecture_id = ? AND a.status != 'archived'
        AND a.id NOT IN (SELECT COALESCE(assessment_id,'') FROM lecture_nodes WHERE lecture_id = ?)
      ORDER BY a.created_at`, lectureId, lectureId);
  let pos = sections.length;
  for (const a of linked) {
    run(`INSERT INTO lecture_nodes (id, lecture_id, parent_id, position, title, type, assessment_id, is_visible, created_at)
         VALUES (?,?,NULL,?,?,?,?,1,?)`,
      id("nd"), lectureId, pos++, a.title || "تقييم", a.kind === "exam" ? "exam" : "homework", a.id, now);
  }
}

function completionSets(lectureId: string, studentId: string) {
  const doneItems = new Set(all<any>(
    `SELECT ci.id FROM content_completions cc JOIN content_items ci ON ci.id = cc.content_item_id
      JOIN lecture_sections ls ON ls.id = ci.section_id WHERE ls.lecture_id = ? AND cc.user_id = ?`,
    lectureId, studentId).map((r) => r.id));
  const doneAssess = new Set(all<any>(
    `SELECT DISTINCT assessment_id FROM assessment_attempts WHERE student_user_id = ?`, studentId).map((r) => r.assessment_id));
  return { doneItems, doneAssess };
}

export function lectureTree(lectureId: string, studentId: string | null): LNode[] {
  backfillNodes(lectureId);
  const rows = mergeMissingRows(lectureId, all<any>(
    `SELECT * FROM lecture_nodes WHERE lecture_id = ? AND is_visible = 1 ORDER BY position, created_at`, lectureId));
  const { doneItems, doneAssess } = studentId ? completionSets(lectureId, studentId) : { doneItems: new Set(), doneAssess: new Set() };
  const views = new Map<string, number>();
  if (studentId) {
    all<any>(`SELECT cc.content_item_id, COUNT(DISTINCT cc.user_id) v FROM content_completions cc
              JOIN lecture_nodes n ON n.content_item_id = cc.content_item_id
              WHERE n.lecture_id = ? GROUP BY cc.content_item_id`, lectureId)
      .forEach((r) => views.set(r.content_item_id, Number(r.v)));
  }
  // مدد الفيديوهات كلها باستعلام واحد بدل استعلام لكل عقدة
  const durations = new Map<string, any>();
  all<any>(`SELECT ci.id, ci.duration_sec FROM content_items ci
              JOIN lecture_sections s ON s.id = ci.section_id WHERE s.lecture_id = ?`, lectureId)
    .forEach((r) => durations.set(r.id, r.duration_sec));
  const lecture = get<any>(`SELECT open_all FROM lectures WHERE id = ?`, lectureId);
  const openAll = Number(lecture?.open_all ?? 0) === 1;
  // القاعدة: الفيديو والملف مفتوحين دايمًا. القفل بس لما المدرس يفعّل
  // «اقفل اللي بعده» على واجب أو امتحان، وساعتها كل اللي بعده في الكورس بيتقفل.
  const courseId = get<any>(
    `SELECT u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, lectureId
  )?.course_id as string | undefined;
  // «لازم يتعدى»: العنصر بيقفل اللي بعده لحد ما الطالب يخلصه. المفتاح لكل عنصر،
  // وأي نوع (فيديو، ملف، واجب، امتحان) مش الواجب والامتحان بس.
  const isGateRow = (r: any) => Number(r.unlocks_next ?? 1) === 1;
  // أقرب بوابة قبل المحاضرة دي في ترتيب الكورس، ولسه الطالب مخلصهاش
  let beforeBlocker: any = null;
  if (studentId && courseId) {
    const order = all<any>(
      `SELECT l.id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY u.position, l.position, l.id`,
      courseId
    ).map((r) => r.id as string);
    const myIdx = order.indexOf(lectureId);
    // المحاضرة مقفولة لحد ما آخر عنصر في المحاضرة اللي قبلها يخلص.
    // قاعدة واحدة: مفيش استثناء لبوايات الواجب/الامتحان القديمة.
    if (myIdx > 0) {
      const prevLectureId = order[myIdx - 1];
      const prevNodes = all<any>(
        `SELECT n.* FROM lecture_nodes n
          WHERE n.is_visible = 1 AND n.lecture_id = ?
          ORDER BY n.position, n.created_at`, prevLectureId);
      const lastPrev = prevNodes.length ? prevNodes[prevNodes.length - 1] : null;
      if (lastPrev) {
        const prevDone = lastPrev.content_item_id
          ? doneItems.has(lastPrev.content_item_id)
          : lastPrev.assessment_id ? doneAssess.has(lastPrev.assessment_id) : true;
        if (!prevDone) beforeBlocker = lastPrev;
      }
    }
  }
  const build = (parentId: string | null): LNode[] => {
    const kids = rows.filter((r) => (r.parent_id ?? null) === parentId);
    let prevIncomplete: any = null;
    return kids.map((r) => {
      const children = r.type === "section" ? build(r.id) : [];
      const done = r.type === "section"
        ? children.length > 0 && children.every((c) => c.done)
        : r.content_item_id ? doneItems.has(r.content_item_id)
        : r.assessment_id ? doneAssess.has(r.assessment_id) : false;
      const blocker = prevIncomplete ?? beforeBlocker;
      const locked = !openAll && !!blocker;
      const reason = locked && blocker
        ? (blocker.type === "exam" ? `حل امتحان «${cleanTitle(blocker.title)}» الأول عشان يفتح`
          : blocker.type === "homework" ? `سلّم «${cleanTitle(blocker.title)}» الأول عشان يفتح`
          : `خلّص «${cleanTitle(blocker.title)}» الأول عشان يفتح`)
        : null;
      const item = r.content_item_id ? { duration_sec: durations.get(r.content_item_id) ?? null } : null;
      const node: LNode = {
        id: r.id, lecture_id: r.lecture_id, parent_id: r.parent_id ?? null, position: Number(r.position),
        title: cleanTitle(r.title), type: r.type, content_item_id: r.content_item_id ?? null,
        assessment_id: r.assessment_id ?? null, children, done, locked, reason,
        meta: {
          duration_sec: item?.duration_sec ?? null,
          views: r.content_item_id ? views.get(r.content_item_id) ?? 0 : 0,
        },
      };
      // القسم المقفول بيقفل كل اللي جواه، القفل بينزل للمستوى اللي تحته.
      if (node.locked && children.length) {
        const seal = (kids: LNode[]) => kids.forEach((k) => {
          if (!k.locked) { k.locked = true; k.reason = k.reason ?? node.reason; }
          seal(k.children);
        });
        seal(children);
      }
      // العنصر اللي عليه «لازم يتعدى» ولسه ما اتعداش بيقفل اللي بعده.
      if (!done && isGateRow(r)) prevIncomplete = node;
      return node;
    });
  };
  return build(null);
}

export function nodeAction(type: NodeType): string {
  if (type === "homework") return "تسليم الواجب";
  if (type === "exam") return "حل الامتحان";
  if (type === "pdf") return "فتح الملف";
  if (type === "video") return "مشاهدة";
  if (type === "image") return "عرض";
  if (type === "link") return "فتح";
  return "فتح";
}

export function nodeIcon(type: NodeType) {
  return type;
}

/**
 * سبب قفل المحاضرة نفسها: آخر عنصر في المحاضرة اللي قبلها لسه ما خلصش.
 * نفس القاعدة اللي بتقفل العناصر، من غير استثناءات.
 */
export function lectureLockReason(lectureId: string, studentId?: string | null): string | null {
  if (!studentId) return null;
  const lecture = get<any>(`SELECT open_all FROM lectures WHERE id = ?`, lectureId);
  if (Number(lecture?.open_all ?? 0) === 1) return null;
  const courseId = get<any>(
    `SELECT u.course_id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE l.id = ?`, lectureId
  )?.course_id as string | undefined;
  if (!courseId) return null;
  const order = all<any>(
    `SELECT l.id FROM lectures l JOIN course_units u ON u.id = l.unit_id WHERE u.course_id = ? ORDER BY u.position, l.position, l.id`,
    courseId
  ).map((r) => r.id as string);
  const myIdx = order.indexOf(lectureId);
  if (myIdx <= 0) return null;
  // آخر عقدة في المحاضرة اللي قبلها، بنفس منطق شجرة المحاضرة (بما فيها الأقسام)
  const prevTree = lectureTree(order[myIdx - 1], studentId);
  const lastPrev = prevTree.length ? prevTree[prevTree.length - 1] : null;
  if (!lastPrev || lastPrev.done) return null;
  // السبب بيذكر المحاضرة اللي قبلها، مش عنصر جواها
  const prevTitle = String(get<any>(`SELECT title FROM lectures WHERE id = ?`, order[myIdx - 1])?.title ?? "").replace(/\s+/g, " ").trim();
  // جملة واحدة قصيرة: سبب القفل بس، من غير شرح.
  const what = lastPrev.type === "exam" ? "امتحان" : lastPrev.type === "homework" ? "واجب" : "آخر عنصر";
  const short = prevTitle.length > 42 ? `${prevTitle.slice(0, 42)}…` : prevTitle;
  return `لسه ما خلّصتش ${what} «${short}»`;
}
