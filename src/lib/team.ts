import { SessionUser } from "./auth";
import { get } from "./db";
import {
  ADMIN_SPECIALTIES, SHARED_ADMIN_PATHS, SHARED_TEACHER_PATHS, TEAM_SPECIALTIES,
  allowedPaths, normalizeSpecialties,
} from "./specialties";

/**
 * مين «صاحب الحساب» اللي البيانات بتتقرأ وتتكتب عليه؟
 * المدرس نفسه = حسابه. عضو فريقه = حساب المدرس اللي ضافه، مش حسابه الشخصي.
 * كل صفحة في منطقة المدرس بتستخدم user.id، والقيمة دي بقت بترجع صاحب الحساب،
 * فمفيش صفحة محتاجة تعرف إذا كان اللي فاتحها عضو فريق ولا لأ.
 */

export interface TeamMembership {
  id: string; teacher_user_id: string; user_id: string;
  role_title: string; permissions_json: string; status: string; created_at: string;
}

export interface AdminMembership {
  id: string; admin_user_id: string; user_id: string;
  role_title: string; permissions_json: string; status: string; created_at: string;
}

/** عضوية نشطة في فريق مدرس (أو undefined لو الحساب مش عضو فريق). */
export function teamMembershipOf(userId: string): TeamMembership | undefined {
  return get<TeamMembership>(
    `SELECT * FROM teacher_team_members WHERE user_id = ? AND status = 'active' LIMIT 1`, userId
  );
}

/** عضوية نشطة في فريق الإدارة. */
export function adminMembershipOf(userId: string): AdminMembership | undefined {
  return get<AdminMembership>(
    `SELECT * FROM admin_team_members WHERE user_id = ? AND status = 'active' LIMIT 1`, userId
  );
}

/** صاحب الحساب: عضو الفريق بيرجع لحساب المدرس، وغيره بيرجع لنفسه. */
export function accountOwnerId(user: SessionUser): string {
  const team = teamMembershipOf(user.id);
  return team?.teacher_user_id ?? user.id;
}

/** نفس الحكاية بس للحساب الإداري: الحساب الفرعي بيرجع للأدمن اللي أنشأه. */
export function adminOwnerId(user: SessionUser): string {
  const member = adminMembershipOf(user.id);
  return member?.admin_user_id ?? user.id;
}

export function teamSpecialtiesOf(userId: string): string[] {
  const member = teamMembershipOf(userId);
  return member ? normalizeSpecialties(member.permissions_json, TEAM_SPECIALTIES) : [];
}

export function adminSpecialtiesOf(userId: string): string[] {
  const member = adminMembershipOf(userId);
  return member ? normalizeSpecialties(member.permissions_json, ADMIN_SPECIALTIES) : [];
}

/** أول صفحة لعضو الفريق: أول تخصص مسموح له، عشان ما يقعش على لوحة المدرس الكاملة. */
export function teacherHomeFor(user: SessionUser): string {
  const member = teamMembershipOf(user.id);
  if (!member) return "/app/teacher";
  const keys = normalizeSpecialties(member.permissions_json, TEAM_SPECIALTIES);
  for (const def of TEAM_SPECIALTIES) if (keys.includes(def.key)) return def.paths[0];
  return "/app/teacher/preview";
}

/** المسارات المفتوحة لعضو فريق مدرس. المدرس نفسه مش محدود. */
export function teacherAllowedPaths(user: SessionUser): string[] | null {
  const member = teamMembershipOf(user.id);
  if (!member) return null;
  return allowedPaths(member.permissions_json, TEAM_SPECIALTIES, SHARED_TEACHER_PATHS);
}

/** أول صفحة لحساب إداري فرعي: أول تخصص مسموح له. */
export function adminHomeFor(user: SessionUser): string {
  const member = adminMembershipOf(user.id);
  if (!member) return "/app/admin";
  const keys = normalizeSpecialties(member.permissions_json, ADMIN_SPECIALTIES);
  for (const def of ADMIN_SPECIALTIES) if (keys.includes(def.key)) return def.paths[0];
  return "/app/admin";
}

/** المسارات المفتوحة لحساب إداري فرعي. الأدمن الأساسي مش محدود. */
export function adminAllowedPaths(user: SessionUser): string[] | null {
  const member = adminMembershipOf(user.id);
  if (!member) return null;
  return allowedPaths(member.permissions_json, ADMIN_SPECIALTIES, SHARED_ADMIN_PATHS);
}
