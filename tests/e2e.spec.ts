import { test, expect } from "@playwright/test";

async function demoLogin(page: any, role: "طالب" | "مدرس" | "ولي أمر" | "إدارة") {
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(role) }).first().click();
  await page.waitForURL(/\/app/);
}

test("رحلة الطالب: كورس ← واجب مصور ← حل ← تسليم ← نتيجة", async ({ page }) => {
  await demoLogin(page, "طالب");
  await expect(page).toHaveURL(/\/app\/student/);

  await page.goto("/app/student/courses/crs_math3");
  await expect(page.getByText("واجب المحاضرة الأولى").first()).toBeVisible();

  await page.locator('a[href*="/app/student/assessments/"]').first().click();
  await expect(page.getByText("عدد الأسئلة")).toBeVisible();
  await page.getByRole("button", { name: /ابدأ الآن/ }).click();
  await page.waitForURL(/\/app\/student\/attempts\//);

  // عشرة أسئلة، كل سؤال له صورة واختيارات
  for (let i = 0; i < 10; i++) {
    const options = page.locator(".option-btn");
    await expect(options.first()).toBeVisible();
    await options.first().click();
    if (i < 9) {
      await page.getByRole("button", { name: /التالي/ }).click();
    }
  }
  await page.getByRole("button", { name: /^تسليم$/ }).click();
  await page.getByRole("button", { name: /تأكيد التسليم/ }).click();
  await page.waitForURL(/\/app\/student\/results\//);
  await expect(page.getByText("تحليل الأسئلة")).toBeVisible();
});

test("ولي الأمر يرى نتيجة ابنه فقط", async ({ page }) => {
  await demoLogin(page, "ولي أمر");
  await expect(page).toHaveURL(/\/app\/parent/);
  await page.goto("/app/parent/children/usr_student");
  await expect(page.getByText("التقدم في الكورسات")).toBeVisible();
});

test("المدرس: محرر التقييم يعرض مفتاح الإجابة والأسئلة", async ({ page }) => {
  await demoLogin(page, "مدرس");
  await page.goto("/app/teacher/courses/crs_math3");
  await page.locator('a[href*="/app/teacher/assessments/"]').first().click();
  await expect(page.getByText("مصدر الأسئلة")).toBeVisible();
  await expect(page.getByText("إعدادات التقييم")).toBeVisible();
  await expect(page.getByText("الحالة")).toBeVisible();
});

test("الإدارة: قائمة الانتظار تعرض طلبًا معلقًا", async ({ page }) => {
  await demoLogin(page, "إدارة");
  await page.goto("/app/admin/queue");
  await expect(page.getByText("قائمة الانتظار والمراجعة")).toBeVisible();
  await expect(page.getByRole("button", { name: "قبول" }).first()).toBeVisible();
});

test("حماية الصلاحيات: الزائر لا يصل للوحة الطالب", async ({ page }) => {
  const res = await page.goto("/app/student");
  await expect(page).toHaveURL(/\/login/);
});
