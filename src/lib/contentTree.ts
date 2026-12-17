import { all, get, id, nowIso, run } from "./db";
export type { NodeKind, TreeNode } from "./contentTreeShared";
export { NODE_KINDS, KIND_LABEL, LEAF_ACTION, leafHref } from "./contentTreeShared";
import type { NodeKind, TreeNode } from "./contentTreeShared";

/**
 * شجرة محتوى الكورس: عقدة واحدة لكل حاجة، والمجلد بيشيل أي نوع جواه لحد أي عمق.
 * kind: folder | video | file | assignment | exam | text
 */
export function courseNodes(courseId: string): TreeNode[] {
  return all<TreeNode>(
    `SELECT n.*, ma.original_name, ma.byte_size, ma.page_count,
        (SELECT COUNT(*) FROM assessment_questions q JOIN assessment_versions v ON v.id = q.version_id
           WHERE v.assessment_id = n.assessment_id) AS q_count
     FROM content_nodes n
     LEFT JOIN media_assets ma ON ma.id = n.media_asset_id
     WHERE n.course_id = ?
     ORDER BY n.position, n.created_at`,
    courseId
  );
}

export function childrenOf(nodes: TreeNode[], parentId: string | null) {
  return nodes.filter((n) => (n.parent_id ?? null) === (parentId ?? null));
}

export function nodeById(nodes: TreeNode[], nodeId: string) {
  return nodes.find((n) => n.id === nodeId) ?? null;
}

/** سلسلة الآباء من الجذر للعقدة الحالية، للـ breadcrumb. */
export function pathTo(nodes: TreeNode[], folderId: string | null) {
  const out: TreeNode[] = [];
  let cur = folderId ? nodeById(nodes, folderId) : null;
  let guard = 0;
  while (cur && guard++ < 50) {
    out.unshift(cur);
    cur = cur.parent_id ? nodeById(nodes, cur.parent_id) : null;
  }
  return out;
}

export function descendantsOf(nodes: TreeNode[], nodeId: string): string[] {
  const out: string[] = [];
  const walk = (pid: string) => {
    for (const n of nodes) {
      if (n.parent_id === pid) { out.push(n.id); walk(n.id); }
    }
  };
  walk(nodeId);
  return out;
}

export function createNode(opts: {
  courseId: string; parentId: string | null; kind: NodeKind; title: string;
  payload?: any; mediaAssetId?: string | null; assessmentId?: string | null;
  description?: string; gateAfter?: boolean;
}) {
  const pos = (get<any>(
    `SELECT MAX(position) p FROM content_nodes WHERE course_id = ? AND parent_id IS ?`,
    opts.courseId, opts.parentId
  )?.p ?? 0) + 1;
  const nodeId = id("nod");
  run(
    `INSERT INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id, assessment_id, description, gate_after, is_published, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)`,
    nodeId, opts.courseId, opts.parentId, opts.kind, opts.title, pos,
    JSON.stringify(opts.payload ?? {}), opts.mediaAssetId ?? null, opts.assessmentId ?? null,
    opts.description ?? null, opts.gateAfter === false ? 0 : 1, nowIso()
  );
  return nodeId;
}

/** نقل عقدة خطوة لفوق أو لتحت داخل نفس المجلد. */
export function moveNode(courseId: string, nodeId: string, dir: -1 | 1) {
  const nodes = courseNodes(courseId);
  const node = nodeById(nodes, nodeId);
  if (!node) return;
  const siblings = childrenOf(nodes, node.parent_id);
  const idx = siblings.findIndex((n) => n.id === nodeId);
  const swap = siblings[idx + dir];
  if (!swap) return;
  run(`UPDATE content_nodes SET position = ? WHERE id = ?`, swap.position, node.id);
  run(`UPDATE content_nodes SET position = ? WHERE id = ?`, node.position, swap.id);
}

/** حذف عقدة وكل اللي جواها. */
export function deleteNode(nodeId: string) {
  run(`DELETE FROM content_nodes WHERE id = ?`, nodeId);
}

/* ===== القفل: شرط واحد على العقدة أو على مجلد بيقفل كل اللي جواه ===== */
export type LockOn = "submitted" | "completed";

export const LOCK_LABEL: Record<LockOn, string> = {
  submitted: "بعد التسليم",
  completed: "بعد الإخلاص",
};

export interface LockCtx { submitted: Set<string>; completed: Set<string> }

/** محاولات الطالب اللي اتسلّمت أو اتقيّمت. */
export function submittedAssessments(userId: string): Set<string> {
  const rows = all<any>(
    `SELECT DISTINCT assessment_id FROM assessment_attempts
     WHERE student_user_id = ? AND status IN ('submitted','graded')`,
    userId
  );
  return new Set(rows.map((r) => String(r.assessment_id)));
}

export function completedNodes(userId: string): Set<string> {
  const rows = all<any>(`SELECT node_id FROM content_node_completions WHERE user_id = ?`, userId);
  return new Set(rows.map((r) => String(r.node_id)));
}

export function lockCtxFor(userId: string): LockCtx {
  return { submitted: submittedAssessments(userId), completed: completedNodes(userId) };
}

function refSatisfied(nodes: TreeNode[], refId: string, ctx: LockCtx) {
  const ref = nodeById(nodes, refId);
  if (!ref) return true;
  if (ref.kind === "assignment" || ref.kind === "exam") return !!(ref.assessment_id && ctx.submitted.has(ref.assessment_id));
  return ctx.completed.has(ref.id);
}

/** سبب القفل كجملة عربي واضحة، أو null لو مفتوح. بيورّث من أقرب مجلد مقفول. */
export function lockReason(nodes: TreeNode[], node: TreeNode, ctx: LockCtx): string | null {
  let cur: TreeNode | null = node;
  let guard = 0;
  while (cur && guard++ < 60) {
    if (cur.lock_on && cur.lock_ref && !refSatisfied(nodes, cur.lock_ref, ctx)) {
      const ref = nodeById(nodes, cur.lock_ref);
      const title = ref?.title ?? "المحتوى اللي قبله";
      if (cur.lock_on === "submitted") {
        if (ref?.kind === "exam") return `مغلق علشان لسه ما امتحنتش «${title}»`;
        if (ref?.kind === "assignment") return `مغلق علشان لسه ما سلمتش «${title}»`;
        return `مغلق علشان «${title}» لسه ما اتسلّمش`;
      }
      return `مغلق علشان لسه ما خلصتش «${title}»`;
    }
    cur = cur.parent_id ? nodeById(nodes, cur.parent_id) : null;
  }
  return null;
}

/** الفعل اللي على الطالب في آخر السطر، حسب نوع العنصر. */
/** وصف قصير للعقدة (اسم الملف) للاستخدام في صفحة العرض. */
export function nodeLineOf(n: TreeNode) {
  if (n.original_name) return n.original_name;
  return "";
}

/* ===== بوابات متتالية: الواجب/الامتحان بيفتح اللي بعده ===== */
export function isGate(n: TreeNode) {
  return (n.kind === "assignment" || n.kind === "exam") && !!n.assessment_id && n.gate_after !== 0;
}

function gateOpen(n: TreeNode, ctx: LockCtx) {
  return !!(n.assessment_id && ctx.submitted.has(n.assessment_id));
}

/** كل اللي مقفول: بوابات متتالية + القفل اليدوي اللي المدرس حطه. */
export function lockedIds(nodes: TreeNode[], ctx: LockCtx): Set<string> {
  const locked = new Set<string>();
  const markSubtree = (nodeId: string) => {
    locked.add(nodeId);
    for (const d of descendantsOf(nodes, nodeId)) locked.add(d);
  };
  for (const g of nodes) {
    if (!isGate(g) || gateOpen(g, ctx)) continue;
    // القفل بيمشي مع الترتيب في الكورس كله: كل اللي بعد البوابة في نفس المجلد،
    // وكل اللي بعد المجلد اللي جواها، لحد آخر الكورس — بغض النظر عن المحاضرة.
    const sibs = childrenOf(nodes, g.parent_id);
    const idx = sibs.findIndex((x) => x.id === g.id);
    sibs.slice(idx + 1).forEach((x) => markSubtree(x.id));
    let child: TreeNode = g;
    let guard = 0;
    while (child.parent_id && guard++ < 60) {
      const parent = nodeById(nodes, child.parent_id);
      if (!parent) break;
      const up = childrenOf(nodes, parent.parent_id);
      const pIdx = up.findIndex((x) => x.id === parent.id);
      up.slice(pIdx + 1).forEach((x) => markSubtree(x.id));
      child = parent;
    }
  }
  for (const n of nodes) {
    if (n.lock_on && n.lock_ref && !refSatisfied(nodes, n.lock_ref, ctx)) markSubtree(n.id);
  }
  return locked;
}

/** الأوراق بالترتيب جوه مجلد (وبنزول في المجلدات اللي جواه). */
export function leavesUnder(nodes: TreeNode[], folderId: string | null): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (pid: string | null) => {
    for (const n of childrenOf(nodes, pid)) {
      if (n.kind === "folder") walk(n.id);
      else out.push(n);
    }
  };
  walk(folderId);
  return out;
}

/** مكان التوقف اللي الطالب سابه في عنصر. */
export function nodePosition(userId: string, nodeId: string): number {
  const row = get<any>(`SELECT seconds FROM content_node_positions WHERE user_id = ? AND node_id = ?`, userId, nodeId);
  return Number(row?.seconds ?? 0);
}
