/**
 * أنواع إشعارات التطبيق اللي المستخدم يقدر يتحكم فيها، حسب دوره.
 * القاعدة: مفتاح بيظهر للمستخدم لازم يكون بيوصل له فعلاً — مفتاح لنوع
 * إشعار الدور مش بيستلمه = زر ميت.
 */
export const NOTIFICATION_LABELS: Record<string, string> = {
  result: "النتائج والتصحيح",
  order: "الاشتراكات والمدفوعات",
  ticket: "ردود الدعم",
  appeal: "الاعتراضات",
  reminder: "تذكيرات المحتوى والمواعيد",
  link: "طلبات الربط مع ولي الأمر",
  approval: "قرارات الحساب والمراجعة",
  plan_request: "طلبات خطط الاشتراك",
};

const BY_ROLE: Record<string, string[]> = {
  student: ["result", "order", "ticket", "appeal", "reminder", "link", "approval"],
  parent: ["result", "link", "ticket", "approval"],
  teacher: ["order", "ticket", "approval"],
  admin: ["ticket", "order", "approval", "plan_request"],
};

export function notificationKeysFor(role?: string | null): string[] {
  return BY_ROLE[String(role ?? "")] ?? ["ticket", "approval"];
}

export function notificationTypesFor(role?: string | null): [string, string][] {
  return notificationKeysFor(role).map((k) => [k, NOTIFICATION_LABELS[k] ?? k]);
}
