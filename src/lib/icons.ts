/**
 * طقم أيقونات واحد للمنصة كلها: معنى واحد = أيقونة واحدة، من مكتبة واحدة (Lucide)،
 * بنفس المقاس وسمك الخط. أي مكان محتاج أيقونة بياخدها من هنا بالاسم،
 * عشان مفيش أيقونتين لنفس الحاجة ولا أيقونة من طقم تاني.
 */
import {
  AlertTriangle, AlignRight, Atom, Brain, Calculator, Dna, FlaskConical, Globe2, Landmark, Languages, ArrowLeft, ArrowRight, Award, BadgeCheck, BadgeDollarSign, Banknote, BarChart3, Bell, BellRing, BookOpen, Bookmark, Briefcase, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, ClipboardList, Clock, Columns2, Compass, Copy, CreditCard, Download, Eraser, ExternalLink, Eye, EyeOff, FileText, Filter, Flag, Flame, Folder, FolderOpen, FolderPlus, Gauge, GitBranch, GraduationCap, Headphones, Heart, HeartHandshake, Highlighter, History, Home, Hourglass, IdCard, Image, ImagePlus, ImageUp, Inbox, Info, KeyRound, Layers, Library, LifeBuoy, LineChart, Link2, ListChecks, Lock, LogOut, Mail, MapPin, Maximize2, Megaphone, Menu, MessageCircle, MessageSquare, MessagesSquare, Mic, Minimize2, Minus, MinusCircle, MonitorPlay, MonitorSmartphone, Moon, MoreHorizontal, NotebookPen, Package, Palette, Paperclip, Pause, PenLine, Percent, Phone, Play, Plus, Presentation, Printer, Receipt, RectangleHorizontal, RefreshCw, RotateCcw, Save, School, ScrollText, Search, Send, Settings, Share2, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Square, Star, Sun, Target, Ticket, Timer, Trash2, TrendingUp, Trophy, Upload, UserCog, UserPlus, UserRound, UserX, Users, UsersRound, Volume2, VolumeX, Wallet, X, XCircle,
} from "lucide-react";


/** مقاس واحد لكل أيقونة في المنصة، وسمك خط واحد. */
export const ICON_SIZE = 18;
export const ICON_STROKE = 2;

/**
 * سلّم المقاسات الوحيد: أي أيقونة في المنصة بتاخد واحد من الخمسة دول وبس.
 * inline: جوه سطر نص أو وسم صغير · sm: زر صغير أو سطر قائمة · md: الافتراضي
 * lg: زر كبير أو رأس قسم · xl: صورة حالة فراغ أو غلاف.
 */
export const ICON_SIZES = { inline: 14, sm: 16, md: 18, lg: 22, xl: 40 } as const;
export type IconSizeName = keyof typeof ICON_SIZES;

export type IconKey =
  | "academy" | "add" | "alignRight" | "announce" | "audit" | "back" | "book" | "branches"
  | "briefcase" | "calendar" | "camera" | "catalog" | "chart" | "chat" | "check" | "clipboard"
  | "clock" | "close" | "columns" | "copy" | "courses" | "dashboard" | "delete" | "devices"
  | "discover" | "done" | "down" | "download" | "edit" | "eraser" | "exam" | "external"
  | "eye" | "eyeOff" | "file" | "filter" | "flag" | "flame" | "folder" | "folderAdd"
  | "folderOpen" | "graduation" | "headphones" | "heart" | "help" | "highlighter" | "history" | "idCard"
  | "image" | "imageAdd" | "imageUpload" | "inbox" | "info" | "key" | "layers" | "left"
  | "link" | "lock" | "logout" | "mail" | "mapPin" | "maximize" | "megaphone" | "menu"
  | "messages" | "mic" | "minimize" | "minus" | "minusCircle" | "mistakes" | "money" | "moon"
  | "more" | "mute" | "next" | "notifications" | "orders" | "palette" | "paperclip" | "parent"
  | "pause" | "payments" | "percent" | "phone" | "play" | "points" | "presentation" | "price"
  | "print" | "progress" | "queue" | "receipts" | "refresh" | "results" | "right" | "save"
  | "search" | "send" | "settings" | "share" | "shieldAlert" | "shieldCheck" | "sliders" | "sparkles"
  | "star" | "stats" | "stop" | "students" | "sun" | "support" | "target" | "team"
  | "tickets" | "timer" | "trending" | "trophy" | "undo" | "upload" | "user" | "userAdd"
  | "userBlocked" | "users" | "verified" | "video" | "volume" | "wallet" | "warning" | "wide"
  | "comment" | "xCircle"
  | "subMath" | "subPhysics" | "subChemistry" | "subBiology" | "subLanguage"
  | "subHistory" | "subGeography" | "subPhilosophy";

/** الأيقونة الرسمية لكل معنى. مفيش معنى من غير أيقونة، ومفيش أيقونتين لنفس المعنى. */
export const ICONS: Record<IconKey, { icon: any; label: string; group: string }> = {
  dashboard: { icon: Home, label: "الرئيسية", group: "تنقل" },
  discover: { icon: Compass, label: "اكتشف كورسات", group: "تنقل" },
  courses: { icon: BookOpen, label: "الكورسات", group: "تنقل" },
  catalog: { icon: Library, label: "الكتالوج", group: "تنقل" },
  book: { icon: Bookmark, label: "كتاب أو ملزمة", group: "تنقل" },
  // المواد الدراسية: أيقونة لكل مادة، من نفس المكتبة وبنفس المقاس والسمك
  subMath: { icon: Calculator, label: "رياضيات", group: "المواد" },
  subPhysics: { icon: Atom, label: "فيزياء", group: "المواد" },
  subChemistry: { icon: FlaskConical, label: "كيمياء", group: "المواد" },
  subBiology: { icon: Dna, label: "أحياء وعلوم الحياة", group: "المواد" },
  subLanguage: { icon: Languages, label: "لغة عربية أو أجنبية", group: "المواد" },
  subHistory: { icon: Landmark, label: "تاريخ", group: "المواد" },
  subGeography: { icon: Globe2, label: "جغرافيا", group: "المواد" },
  subPhilosophy: { icon: Brain, label: "فلسفة وعلم نفس", group: "المواد" },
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
  alignRight: { icon: AlignRight, label: "محاذاة لليمين", group: "تحكم" },
  price: { icon: BadgeDollarSign, label: "سعر", group: "فلوس" },
  briefcase: { icon: Briefcase, label: "أعمال", group: "نظام" },
  camera: { icon: Camera, label: "كاميرا", group: "تحكم" },
  columns: { icon: Columns2, label: "عمودان", group: "تحكم" },
  eraser: { icon: Eraser, label: "ممحاة", group: "تحكم" },
  eyeOff: { icon: EyeOff, label: "مخفي", group: "حالة" },
  flag: { icon: Flag, label: "بلاغ", group: "حالة" },
  folder: { icon: Folder, label: "مجلد", group: "محتوى" },
  folderOpen: { icon: FolderOpen, label: "مجلد مفتوح", group: "محتوى" },
  folderAdd: { icon: FolderPlus, label: "مجلد جديد", group: "محتوى" },
  headphones: { icon: Headphones, label: "سماعة", group: "تواصل" },
  heart: { icon: Heart, label: "إعجاب", group: "حالة" },
  highlighter: { icon: Highlighter, label: "تظليل", group: "تحكم" },
  history: { icon: History, label: "سجل التغييرات", group: "نظام" },
  idCard: { icon: IdCard, label: "بطاقة هوية", group: "أشخاص" },
  image: { icon: Image, label: "صورة", group: "محتوى" },
  imageAdd: { icon: ImagePlus, label: "إضافة صورة", group: "محتوى" },
  imageUpload: { icon: ImageUp, label: "رفع صورة", group: "تحكم" },
  inbox: { icon: Inbox, label: "الوارد", group: "تواصل" },
  layers: { icon: Layers, label: "طبقات", group: "نظام" },
  mapPin: { icon: MapPin, label: "مكان", group: "نظام" },
  maximize: { icon: Maximize2, label: "تكبير", group: "تحكم" },
  minimize: { icon: Minimize2, label: "تصغير", group: "تحكم" },
  megaphone: { icon: Megaphone, label: "حملة", group: "تواصل" },
  chat: { icon: MessageSquare, label: "محادثة", group: "تواصل" },
  mic: { icon: Mic, label: "ميكروفون", group: "تحكم" },
  minus: { icon: Minus, label: "ناقص", group: "تحكم" },
  minusCircle: { icon: MinusCircle, label: "إزالة", group: "تحكم" },
  devices: { icon: MonitorSmartphone, label: "أجهزة", group: "نظام" },
  moon: { icon: Moon, label: "الوضع الليلي", group: "حالة" },
  more: { icon: MoreHorizontal, label: "المزيد", group: "تحكم" },
  palette: { icon: Palette, label: "ألوان", group: "نظام" },
  paperclip: { icon: Paperclip, label: "مرفق", group: "تحكم" },
  percent: { icon: Percent, label: "نسبة", group: "فلوس" },
  presentation: { icon: Presentation, label: "عرض تقديمي", group: "محتوى" },
  wide: { icon: RectangleHorizontal, label: "عريض", group: "تحكم" },
  undo: { icon: RotateCcw, label: "تراجع", group: "تحكم" },
  share: { icon: Share2, label: "مشاركة", group: "تحكم" },
  shieldAlert: { icon: ShieldAlert, label: "تحذير أمني", group: "حالة" },
  shieldCheck: { icon: ShieldCheck, label: "تحقق", group: "نظام" },
  stop: { icon: Square, label: "إيقاف", group: "تحكم" },
  sun: { icon: Sun, label: "الوضع النهاري", group: "حالة" },
  target: { icon: Target, label: "هدف", group: "حالة" },
  timer: { icon: Timer, label: "مؤقت", group: "نظام" },
  trending: { icon: TrendingUp, label: "صعود", group: "نظام" },
  userAdd: { icon: UserPlus, label: "إضافة عضو", group: "أشخاص" },
  userBlocked: { icon: UserX, label: "عضو موقوف", group: "أشخاص" },
  volume: { icon: Volume2, label: "صوت", group: "تحكم" },
  mute: { icon: VolumeX, label: "كتم", group: "تحكم" },
  comment: { icon: MessageCircle, label: "تعليق", group: "تواصل" },
  xCircle: { icon: XCircle, label: "خطأ", group: "حالة" },
};

export function iconOf(key: IconKey) {
  return ICONS[key]?.icon ?? Info;
}

/** المكوّن اللي الصفحات بترسمه: بياخد المفتاح، وبيفرض المقاس وسمك الخط من الطقم. */
import type { ComponentProps, ReactElement } from "react";
import { createElement } from "react";
export type IconProps = { k: IconKey; size?: number } &
  Omit<ComponentProps<(typeof ICONS)["dashboard"]["icon"]>, "size" | "strokeWidth">;

export function Icon({ k, size = ICON_SIZE, ...rest }: IconProps): ReactElement {
  return createElement(iconOf(k), { size, strokeWidth: ICON_STROKE, ...rest });
}
