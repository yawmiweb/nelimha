/**
 * طقم أيقونات واحد للمنصة كلها: معنى واحد = أيقونة واحدة، من مكتبة واحدة (Lucide)،
 * بنفس المقاس وسمك الخط. أي مكان محتاج أيقونة بياخدها من هنا بالاسم،
 * عشان مفيش أيقونتين لنفس الحاجة ولا أيقونة من طقم تاني.
 */
import {
  AlertTriangle, ArrowLeft, ArrowRight, Award, BadgeCheck, Banknote, BarChart3, Bell, BellRing, BookOpen, Bookmark, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, ClipboardList, Clock, Compass, Copy, CreditCard, Download, ExternalLink, Eye, FileText, Filter, Flame, Gauge, GitBranch, GraduationCap, HeartHandshake, Home, Hourglass, Info, KeyRound, Library, LifeBuoy, LineChart, Link2, ListChecks, Lock, LogOut, Mail, Menu, MessagesSquare, MonitorPlay, NotebookPen, Package, Pause, PenLine, Phone, Play, Plus, Printer, Receipt, RefreshCw, Save, School, ScrollText, Search, Send, Settings, SlidersHorizontal, Sparkles, Star, Ticket, Trash2, Trophy, Upload, UserCog, UserRound, Users, UsersRound, Wallet, X,
} from "lucide-react";

/** مقاس واحد لكل أيقونة في المنصة، وسمك خط واحد. */
export const ICON_SIZE = 18;
export const ICON_STROKE = 2;

export type IconKey =
  | "dashboard" | "discover" | "courses" | "catalog" | "book" | "file" | "video" | "exam"
  | "results" | "points" | "progress" | "mistakes" | "students" | "parent" | "team" | "graduation"
  | "payments" | "wallet" | "orders" | "receipts" | "tickets" | "support" | "messages" | "help"
  | "notifications" | "announce" | "settings" | "sliders" | "queue" | "users" | "user" | "audit"
  | "academy" | "branches" | "stats" | "chart" | "key" | "eye" | "clipboard" | "calendar" | "clock"
  | "lock" | "play" | "pause" | "check" | "done" | "close" | "add" | "edit" | "delete" | "save"
  | "send" | "upload" | "download" | "search" | "filter" | "back" | "next" | "down" | "left" | "right"
  | "warning" | "info" | "star" | "trophy" | "flame" | "sparkles" | "external" | "link" | "copy"
  | "print" | "refresh" | "menu" | "logout" | "mail" | "phone" | "verified" | "money";

/** الأيقونة الرسمية لكل معنى. مفيش معنى من غير أيقونة، ومفيش أيقونتين لنفس المعنى. */
export const ICONS: Record<IconKey, { icon: any; label: string; group: string }> = {
  dashboard: { icon: Home, label: "الرئيسية", group: "تنقل" },
  discover: { icon: Compass, label: "اكتشف كورسات", group: "تنقل" },
  courses: { icon: BookOpen, label: "الكورسات", group: "تنقل" },
  catalog: { icon: Library, label: "الكتالوج", group: "تنقل" },
  book: { icon: Bookmark, label: "كتاب أو ملزمة", group: "تنقل" },
  file: { icon: FileText, label: "ملف", group: "محتوى" },
  video: { icon: MonitorPlay, label: "فيديو أو محاضرة", group: "محتوى" },
  exam: { icon: ClipboardCheck, label: "امتحان", group: "محتوى" },
  results: { icon: ListChecks, label: "النتائج", group: "محتوى" },
  points: { icon: Award, label: "النقاط والأوائل", group: "محتوى" },
  progress: { icon: Gauge, label: "التقدم", group: "محتوى" },
  mistakes: { icon: NotebookPen, label: "دفتر الأخطاء", group: "محتوى" },
  students: { icon: Users, label: "الطلاب", group: "أشخاص" },
  parent: { icon: HeartHandshake, label: "ولي الأمر", group: "أشخاص" },
  team: { icon: UserCog, label: "الفريق", group: "أشخاص" },
  graduation: { icon: GraduationCap, label: "صف دراسي", group: "أشخاص" },
  users: { icon: UsersRound, label: "المستخدمون", group: "أشخاص" },
  user: { icon: UserRound, label: "الملف الشخصي", group: "أشخاص" },
  payments: { icon: CreditCard, label: "طرق الدفع", group: "فلوس" },
  wallet: { icon: Wallet, label: "المحفظة", group: "فلوس" },
  orders: { icon: Package, label: "الطلبات", group: "فلوس" },
  receipts: { icon: Receipt, label: "المستحقات والفواتير", group: "فلوس" },
  money: { icon: Banknote, label: "فلوس", group: "فلوس" },
  tickets: { icon: Ticket, label: "تذاكر الدعم", group: "تواصل" },
  support: { icon: LifeBuoy, label: "الدعم", group: "تواصل" },
  messages: { icon: MessagesSquare, label: "الرسايل", group: "تواصل" },
  help: { icon: CircleHelp, label: "مساعدة", group: "تواصل" },
  notifications: { icon: Bell, label: "الإشعارات", group: "تواصل" },
  announce: { icon: BellRing, label: "إعلان", group: "تواصل" },
  settings: { icon: Settings, label: "الإعدادات", group: "نظام" },
  sliders: { icon: SlidersHorizontal, label: "تفضيلات", group: "نظام" },
  queue: { icon: Hourglass, label: "قائمة الانتظار", group: "نظام" },
  audit: { icon: ScrollText, label: "سجل التدقيق", group: "نظام" },
  academy: { icon: School, label: "أكاديمية", group: "نظام" },
  branches: { icon: GitBranch, label: "فروع", group: "نظام" },
  stats: { icon: BarChart3, label: "إحصائيات", group: "نظام" },
  chart: { icon: LineChart, label: "رسم بياني", group: "نظام" },
  key: { icon: KeyRound, label: "كلمة مرور", group: "نظام" },
  eye: { icon: Eye, label: "معاينة", group: "نظام" },
  clipboard: { icon: ClipboardList, label: "قائمة", group: "نظام" },
  calendar: { icon: CalendarDays, label: "تقويم", group: "نظام" },
  clock: { icon: Clock, label: "وقت", group: "نظام" },
  lock: { icon: Lock, label: "مقفول", group: "نظام" },
  play: { icon: Play, label: "تشغيل", group: "تحكم" },
  pause: { icon: Pause, label: "إيقاف مؤقت", group: "تحكم" },
  check: { icon: Check, label: "صح", group: "تحكم" },
  done: { icon: CheckCircle2, label: "تم", group: "تحكم" },
  close: { icon: X, label: "إغلاق", group: "تحكم" },
  add: { icon: Plus, label: "إضافة", group: "تحكم" },
  edit: { icon: PenLine, label: "تعديل", group: "تحكم" },
  delete: { icon: Trash2, label: "حذف", group: "تحكم" },
  save: { icon: Save, label: "حفظ", group: "تحكم" },
  send: { icon: Send, label: "إرسال", group: "تحكم" },
  upload: { icon: Upload, label: "رفع", group: "تحكم" },
  download: { icon: Download, label: "تنزيل", group: "تحكم" },
  search: { icon: Search, label: "بحث", group: "تحكم" },
  filter: { icon: Filter, label: "تصفية", group: "تحكم" },
  back: { icon: ArrowRight, label: "رجوع", group: "تحكم" },
  next: { icon: ArrowLeft, label: "التالي", group: "تحكم" },
  down: { icon: ChevronDown, label: "تحت", group: "تحكم" },
  left: { icon: ChevronLeft, label: "شمال", group: "تحكم" },
  right: { icon: ChevronRight, label: "يمين", group: "تحكم" },
  warning: { icon: AlertTriangle, label: "تنبيه", group: "حالة" },
  info: { icon: Info, label: "معلومة", group: "حالة" },
  star: { icon: Star, label: "نجمة", group: "حالة" },
  trophy: { icon: Trophy, label: "كأس", group: "حالة" },
  flame: { icon: Flame, label: "حماس", group: "حالة" },
  sparkles: { icon: Sparkles, label: "جديد", group: "حالة" },
  verified: { icon: BadgeCheck, label: "موثّق", group: "حالة" },
  external: { icon: ExternalLink, label: "فتح خارجي", group: "حالة" },
  link: { icon: Link2, label: "لينك", group: "حالة" },
  copy: { icon: Copy, label: "نسخ", group: "حالة" },
  print: { icon: Printer, label: "طباعة", group: "حالة" },
  refresh: { icon: RefreshCw, label: "تحديث", group: "حالة" },
  menu: { icon: Menu, label: "القائمة", group: "حالة" },
  logout: { icon: LogOut, label: "خروج", group: "حالة" },
  mail: { icon: Mail, label: "بريد", group: "حالة" },
  phone: { icon: Phone, label: "تليفون", group: "حالة" },
};

export function iconOf(key: IconKey) {
  return ICONS[key]?.icon ?? Info;
}
