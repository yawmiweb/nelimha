import Link from "next/link";

/**
 * غلاف المنصة: بانر مرسوم بالكود، عائلة واحدة وكل صفحة ليها رسمتها.
 * مش بيتستخدم لأغلفة الكورسات (دي بيعملها المدرس بنفسه).
 */
export type CoverVariant = "store" | "discover" | "home" | "wallet" | "support" | "teacher" | "teachers" | "plans" | "progress";

const ART: Record<CoverVariant, React.ReactNode> = {
  store: (
    <g>
      <ellipse cx="100" cy="127" rx="66" ry="9" fill="#241640" opacity=".22" />
      <rect x="30" y="34" width="64" height="88" rx="10" fill="#fff" opacity=".16" transform="rotate(-9 62 78)" />
      <rect x="112" y="30" width="60" height="92" rx="10" fill="#fff" opacity=".12" transform="rotate(8 142 76)" />
      <rect x="46" y="26" width="70" height="96" rx="12" fill="#fff" opacity=".95" />
      <rect x="58" y="40" width="46" height="6" rx="3" fill="#8859FF" opacity=".5" />
      <rect x="58" y="54" width="34" height="6" rx="3" fill="#8859FF" opacity=".3" />
      <rect x="58" y="76" width="46" height="30" rx="8" fill="#F9E3D5" />
      <rect x="106" y="60" width="52" height="62" rx="11" fill="#fff" opacity=".9" />
      <rect x="116" y="72" width="32" height="6" rx="3" fill="#8859FF" opacity=".45" />
      <rect x="116" y="86" width="22" height="6" rx="3" fill="#8859FF" opacity=".28" />
      <circle cx="132" cy="106" r="8" fill="#8859FF" opacity=".55" />
    </g>
  ),
  discover: (
    <g>
      <ellipse cx="100" cy="127" rx="62" ry="9" fill="#241640" opacity=".22" />
      <circle cx="104" cy="66" r="52" fill="#fff" opacity=".12" />
      <circle cx="86" cy="58" r="34" fill="none" stroke="#fff" strokeWidth="10" opacity=".95" />
      <rect x="110" y="82" width="34" height="11" rx="5.5" transform="rotate(42 110 82)" fill="#F9E3D5" />
      <rect x="30" y="96" width="74" height="24" rx="12" fill="#fff" opacity=".85" />
      <rect x="112" y="96" width="50" height="24" rx="12" fill="#fff" opacity=".5" />
      <circle cx="146" cy="38" r="12" fill="#F9E3D5" opacity=".7" />
    </g>
  ),
  home: (
    <g>
      {/* رصة كتب: وش الغلاف فوق، حواف ورق على الجانبين، ظل واحد وإضاءة من فوق يمين */}
      <ellipse cx="92" cy="132" rx="70" ry="9" fill="#241640" opacity=".22" />
      {/* الكتاب السفلي */}
      <path d="M26 94 L100 71 L174 94 L100 117 Z" fill="#F2E0CE" />
      <path d="M26 94 L100 117 L100 130 L26 107 Z" fill="#F5EDE3" />
      <path d="M100 117 L174 94 L174 107 L100 130 Z" fill="#FDF9F4" />
      <path d="M34 99 L96 118 M34 104 L96 123 M34 109 L96 128" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M106 121 L168 100 M106 126 L168 105 M106 131 L168 110" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M26 94 L100 117 L174 94" stroke="#E2C9B2" strokeWidth="1.2" fill="none" />
      {/* الكتاب الأوسط */}
      <path d="M40 74 L100 56 L160 74 L100 92 Z" fill="#FBF1E7" />
      <path d="M40 74 L100 92 L100 102 L40 84 Z" fill="#F5EDE3" />
      <path d="M100 92 L160 74 L160 84 L100 102 Z" fill="#FDF9F4" />
      <path d="M47 78 L96 93 M47 82 L96 97" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M106 96 L154 80 M106 100 L154 84" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M40 74 L100 92 L160 74" stroke="#E2C9B2" strokeWidth="1.2" fill="none" />
      {/* الكتاب العلوي */}
      <path d="M56 54 L104 40 L152 54 L104 68 Z" fill="#fff" />
      <path d="M56 54 L104 68 L104 77 L56 63 Z" fill="#F5EDE3" />
      <path d="M104 68 L152 54 L152 63 L104 77 Z" fill="#FDF9F4" />
      <path d="M62 57 L100 69 M62 61 L100 73" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M110 71 L146 58 M110 75 L146 62" stroke="#DFC8B4" strokeWidth="1" />
      <path d="M56 54 L104 68 L152 54" stroke="#E2C9B2" strokeWidth="1.2" fill="none" />
      {/* علامة واحدة، نازلة من الكتاب العلوي على حرف الورق */}
      <path d="M128 45 L136 42 L136 80 L132 75 L128 81 Z" fill="#8859FF" />
    </g>
  ),
  wallet: (
    <g>
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="34" y="30" width="132" height="82" rx="16" fill="#fff" opacity=".14" transform="rotate(-5 100 71)" />
      <rect x="26" y="40" width="140" height="80" rx="17" fill="#fff" opacity=".95" />
      <rect x="26" y="58" width="140" height="15" fill="#8859FF" opacity=".22" />
      <rect x="112" y="78" width="52" height="32" rx="11" fill="#F9E3D5" />
      <circle cx="138" cy="94" r="8" fill="#8859FF" opacity=".7" />
      <rect x="42" y="82" width="34" height="6" rx="3" fill="#8859FF" opacity=".3" />
      <rect x="42" y="96" width="24" height="6" rx="3" fill="#8859FF" opacity=".2" />
      <circle cx="70" cy="102" r="16" fill="#8859FF" opacity=".16" />
    </g>
  ),
  support: (
    <g>
      <ellipse cx="100" cy="127" rx="62" ry="9" fill="#241640" opacity=".22" />
      <rect x="34" y="20" width="86" height="56" rx="16" fill="#fff" opacity=".14" />
      <rect x="24" y="34" width="104" height="62" rx="18" fill="#fff" opacity=".95" />
      <rect x="88" y="82" width="76" height="46" rx="16" fill="#F9E3D5" />
      <circle cx="50" cy="62" r="5" fill="#8859FF" opacity=".6" />
      <circle cx="68" cy="62" r="5" fill="#8859FF" opacity=".45" />
      <circle cx="86" cy="62" r="5" fill="#8859FF" opacity=".3" />
      <rect x="102" y="98" width="46" height="6" rx="3" fill="#8859FF" opacity=".4" />
      <rect x="102" y="110" width="30" height="6" rx="3" fill="#8859FF" opacity=".28" />
    </g>
  ),
  teacher: (
    <g>
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="24" y="22" width="122" height="84" rx="13" fill="#fff" opacity=".14" transform="rotate(-4 85 64)" />
      <rect x="18" y="26" width="124" height="84" rx="13" fill="#fff" opacity=".95" />
      <rect x="34" y="44" width="60" height="6" rx="3" fill="#8859FF" opacity=".5" />
      <rect x="34" y="60" width="80" height="6" rx="3" fill="#8859FF" opacity=".32" />
      <rect x="34" y="76" width="44" height="6" rx="3" fill="#8859FF" opacity=".2" />
      <circle cx="132" cy="94" r="22" fill="#F9E3D5" />
      <circle cx="162" cy="94" r="22" fill="#fff" opacity=".8" />
      <circle cx="132" cy="88" r="7" fill="#8859FF" opacity=".55" />
    </g>
  ),
  teachers: (
    <g>
      {/* كارت مدرس: صورة دائرية واسم وخطين، وشارة تشغيل للحصة */}
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="24" y="22" width="152" height="88" rx="12" fill="#fff" opacity=".14" />
      <rect x="52" y="38" width="96" height="80" rx="14" fill="#fff" opacity=".95" />
      <circle cx="100" cy="64" r="16" fill="#F9E3D5" />
      <circle cx="100" cy="59" r="6" fill="#8859FF" opacity=".55" />
      <path d="M87 76 q13 -11 26 0 z" fill="#8859FF" opacity=".35" />
      <rect x="72" y="90" width="56" height="6" rx="3" fill="#8859FF" opacity=".45" />
      <rect x="84" y="102" width="32" height="6" rx="3" fill="#8859FF" opacity=".25" />
      <circle cx="148" cy="96" r="17" fill="#8859FF" opacity=".9" />
      <path d="M144 88 L156 96 L144 104 Z" fill="#fff" />
    </g>
  ),
  plans: (
    <g>
      {/* تلات كروت خطط، الوسطاني هو المختار */}
      <ellipse cx="100" cy="127" rx="64" ry="9" fill="#241640" opacity=".22" />
      <rect x="24" y="36" width="58" height="76" rx="12" fill="#fff" opacity=".5" transform="rotate(-7 53 74)" />
      <rect x="118" y="36" width="58" height="76" rx="12" fill="#fff" opacity=".5" transform="rotate(7 147 74)" />
      <rect x="60" y="26" width="80" height="92" rx="14" fill="#fff" />
      <rect x="74" y="42" width="52" height="8" rx="4" fill="#8859FF" opacity=".5" />
      <rect x="74" y="58" width="36" height="6" rx="3" fill="#8859FF" opacity=".28" />
      <rect x="74" y="72" width="44" height="6" rx="3" fill="#8859FF" opacity=".2" />
      <rect x="74" y="90" width="52" height="16" rx="8" fill="#F9E3D5" />
      <circle cx="86" cy="98" r="4" fill="#8859FF" opacity=".7" />
    </g>
  ),
  progress: (
    <g>
      {/* دايرة تقدم وأعمدة نسبة */}
      <ellipse cx="100" cy="127" rx="62" ry="9" fill="#241640" opacity=".22" />
      <circle cx="70" cy="70" r="38" fill="none" stroke="#fff" strokeWidth="12" opacity=".22" />
      <circle cx="70" cy="70" r="38" fill="none" stroke="#fff" strokeWidth="12" opacity=".95"
        strokeDasharray="167 239" strokeLinecap="round" transform="rotate(-90 70 70)" />
      <circle cx="70" cy="70" r="17" fill="#F9E3D5" opacity=".92" />
      <rect x="124" y="44" width="52" height="12" rx="6" fill="#fff" opacity=".95" />
      <rect x="124" y="44" width="34" height="12" rx="6" fill="#8859FF" opacity=".75" />
      <rect x="124" y="68" width="52" height="12" rx="6" fill="#fff" opacity=".55" />
      <rect x="124" y="68" width="22" height="12" rx="6" fill="#8859FF" opacity=".6" />
      <rect x="124" y="92" width="52" height="12" rx="6" fill="#fff" opacity=".32" />
    </g>
  ),
};
const COPY: Record<CoverVariant, { title: string; line: string; cta: string; href: string }> = {
  store: { title: "مكتبة الكتب", line: "كتب وملخصات توصلك لباب البيت", cta: "اتفرج على الكتب", href: "/store" },
  discover: { title: "اكتشف كورسات", line: "اختار كورسك وابدأ من أول درس", cta: "شوف الكورسات", href: "#courses" },
  home: { title: "كل محتواك في شجرة واحدة", line: "مجلدات وعناصر جوه بعضها، بترتيبك", cta: "افتح كورساتي", href: "/app/student/courses" },
  wallet: { title: "محفظتك", line: "اشحن، اشترك، وتابع كل جنيه", cta: "اشحن المحفظة", href: "#topup" },
  support: { title: "الدعم معاك", line: "ابعت رسالتك وهنرد عليك هنا", cta: "افتح تذكرة", href: "#new-ticket" },
  teacher: { title: "صفحتك كمدرس", line: "كورساتك، طلابك، وسمعتك", cta: "شوف صفحتك", href: "/app/teacher/preview/profile" },
  teachers: { title: "المدرسين", line: "اختار مدرسك وشوف كورساته", cta: "شوف المدرسين", href: "/teachers" },
  plans: { title: "الخطط", line: "خطة على مقاسك تفتح كورساتك", cta: "شوف الخطط", href: "/courses" },
  progress: { title: "تقدمك", line: "نسبتك ودرجاتك ونقاطك محسوبة", cta: "شوف تقدمي", href: "/app/student/results" },
};

/** slot الرسم: مربع 16:9 جوه الإطار البنفسجي.
 *  لما ييجي رسم AI، بيتحط ملف في /public/covers/<variant>.webp
 *  ويتغيّر الـ svg هنا لـ <img src={`/covers/${variant}.webp`} alt="" />
 *  والقياسات ما تتغيّرش لأن الـ slot هو اللي ماسك النسبة. */
export function CoverArt({ variant }: { variant: CoverVariant }) {
  return (
    <svg className="pcover-art" viewBox="0 0 200 140" role="img" aria-hidden="true" focusable="false">
      {ART[variant]}
    </svg>
  );
}

export function PlatformCover({ variant, compact = false, title, line, cta, href }: {
  variant: CoverVariant; compact?: boolean;
  title?: string; line?: string; cta?: string; href?: string;
}) {
  const c = { ...COPY[variant], ...(title ? { title } : {}), ...(line ? { line } : {}), ...(cta ? { cta } : {}), ...(href ? { href } : {}) };
  return (
    <section className={`pcover${compact ? " is-compact" : ""}`} aria-label={c.title}>
      <div className="pcover-text">
        <h2 className="pcover-title">{c.title}</h2>
        <p className="pcover-line">{c.line}</p>
        <Link href={c.href} className="pcover-cta">{c.cta}</Link>
      </div>
      <div className="pcover-art-slot">
        <CoverArt variant={variant} />
      </div>
    </section>
  );
}
