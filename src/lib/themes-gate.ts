import { hasRole, type SessionUser } from "./auth";
import { accountOwnerId } from "./team";
import { planAllows } from "./plans";

/**
 * السمات (القوالب والألوان) ميزة خطة للمدرس: المجانية من غيرها، والخطط المدفوعة بتفتحها.
 * الطالب وولي الأمر والإدارة مالهمش خطة، فبتفضل مفتوحة لهم زي ما هي.
 */
export function themesAllowed(user: SessionUser): boolean {
  const teacherSide = hasRole(user, "teacher") || hasRole(user, "teacher_team") || hasRole(user, "academy");
  if (!teacherSide) return true;
  return planAllows(accountOwnerId(user), "themes");
}
