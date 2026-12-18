import { redirect } from "next/navigation";

export const metadata = { title: "الرسايل | نِلِمّها" };

export default function TeacherWhatsAppMoved() {
  redirect("/app/teacher/messages");
}
