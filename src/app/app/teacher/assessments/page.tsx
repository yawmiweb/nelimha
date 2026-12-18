import { redirect } from "next/navigation";

// التقييمات بتتفتح من جوه الكورس، فالمسار ده بيرجّع لقائمة الكورسات بدل 404
export default function TeacherAssessmentsIndex() {
  redirect("/app/teacher/courses");
}
