import { redirect } from "next/navigation";

// المحاضرات بتتفتح من جوه الكورس، فمفيش صفحة مستقلة ليها.
export default function TeacherLecturesIndex() {
  redirect("/app/teacher/courses");
}
