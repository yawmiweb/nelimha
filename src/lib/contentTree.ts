import { all, get, id, nowIso, run } from "./db";

/**
 * شجرة محتوى الكورس: عقدة واحدة لكل حاجة، والمجلد بيشيل أي نوع جواه لحد أي عمق.
 * kind: folder | video | file | assignment | exam | text
 */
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
}) {
  const pos = (get<any>(
    `SELECT MAX(position) p FROM content_nodes WHERE course_id = ? AND parent_id IS ?`,
    opts.courseId, opts.parentId
  )?.p ?? 0) + 1;
  const nodeId = id("nod");
  run(
    `INSERT INTO content_nodes (id, course_id, parent_id, kind, title, position, payload_json, media_asset_id, assessment_id, is_published, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,1,?)`,
    nodeId, opts.courseId, opts.parentId, opts.kind, opts.title, pos,
    JSON.stringify(opts.payload ?? {}), opts.mediaAssetId ?? null, opts.assessmentId ?? null, nowIso()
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
