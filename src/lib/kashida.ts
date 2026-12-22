/**
 * كشيدة: تطويل الحرف بين حرفين متصلين فعلًا.
 *
 * القاعدة: المدّة بتتحط بعد آخر حرف بيوصل للي بعده. الحروف اللي مبتوصلش
 * للي بعدها: ا أ إ آ د ذ ر ز و ؤ ة ء ى، فلو آخر حرف في الكلمة واحد منهم،
 * المدّة بتتنقل لآخر زوج متصل قبلهم.
 *
 * مثال: أبـدأ (بعد الباء) مش أبدـا، وحسابـي (بعد الباء) مش حسـابي.
 */

const ARABIC = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3]/;
const NON_JOINING = new Set(["ا", "أ", "إ", "آ", "د", "ذ", "ر", "ز", "و", "ؤ", "ة", "ء", "ى"]);
const TATWEEL = "\u0640";

function isArabic(ch: string): boolean {
  return !!ch && ARABIC.test(ch);
}

/** اسم المنصة من غير تشكيل ولا مدّات، عشان يتقارن في أي كتابة. */
const BRAND_CORE = "نلمها";
function stripMarks(s: string): string {
  return s.replace(/[\u064B-\u0652\u0670\u0640]/g, "");
}

/**
 * اسم المنصة بيتقري غلط لو أخد مدّة («نِلِمّهـا» بتبان كلمة تانية)،
 * فالكلمات اللي هي اسم المنصة بتخرج من الكشيدة زي ما هي. باقي النص زي ما هو.
 */
function isBrandWord(core: string): boolean {
  const bare = stripMarks(core);
  return bare.includes(BRAND_CORE) || bare.includes("نلمهما");
}

/** بيطوّل الكلمة الواحدة لو فيها زوج متصل. الكلمات القصيرة (حرفين) بتفضل زي ما هي. */
export function kashidaWord(word: string): string {
  const chars = Array.from(word);
  if (chars.length < 3) return word;
  if (isBrandWord(word)) return word;
  for (let i = chars.length - 2; i >= 0; i--) {
    if (isArabic(chars[i]) && isArabic(chars[i + 1]) && !NON_JOINING.has(chars[i])) {
      // أدوات التعريف: المدّة بعد لام «ال» قبل حرف مش متصل بتخلي الكلمة تبان مكسورة
      // (الـآن)، فبنسيب الكلمة زي ما هي.
      if (i === 1 && chars[0] === "ا" && chars[1] === "ل") return word;
      return chars.slice(0, i + 1).join("") + TATWEEL + chars.slice(i + 1).join("");
    }
  }
  return word;
}

function splitWord(token: string): { head: string; core: string; tail: string } {
  const chars = Array.from(token);
  let start = 0;
  let end = chars.length;
  while (start < end && !isArabic(chars[start])) start++;
  while (end > start && !isArabic(chars[end - 1])) end--;
  return {
    head: chars.slice(0, start).join(""),
    core: chars.slice(start, end).join(""),
    tail: chars.slice(end).join(""),
  };
}

/** كل كلمة في النص بتاخد مدّة واحدة (لو ينفع). للعناوين والأزرار واللافتات. */
function kashidaRaw(text: string): string {
  return text
    .split(" ")
    .map((token) => {
      if (!token) return token;
      const { head, core, tail } = splitWord(token);
      return head + kashidaWord(core) + tail;
    })
    .join(" ");
}

/**
 * نص الجسم: مدّة على كلمة ورا كلمة، زي ما التسوية العربية بتعمل، * نص الكلمات تقريبًا، مش كلها. بتتخطى الكلمات القصيرة.
 */
function justifyRaw(text: string): string {
  let eligible = 0;
  return text
    .split(" ")
    .map((token) => {
      if (!token) return token;
      const { head, core, tail } = splitWord(token);
      if (Array.from(core).length < 4) return token;
      eligible += 1;
      // تلات كلمات ورا بعض: التانية والتالتة بياخدوا مدّة، والأولى لأ، // فتقريبًا نص الكلمات في السطر بتتطوّل من غير ما السطر يبقى مزحوم.
      if (eligible % 3 === 1) return token;
      const stretched = kashidaWord(core);
      return stretched === core ? token : head + stretched + tail;
    })
    .join(" ");
}

/**
 * عنوان كارت: الكلمات من 4 حروف وطالع بتاخد مدّة، والقصير بيسب فضل للمدّة
 * اللي جنبه فالسطر مايبقاش مزحوم. لو مفيش ولا كلمة طويلة، بنطوّل أطول واحدة.
 */
function kashidaTitleRaw(text: string): string {
  const tokens = text.split(" ");
  let stretched = 0;
  const out = tokens.map((token) => {
    if (!token) return token;
    const { head, core, tail } = splitWord(token);
    if (Array.from(core).length < 4) return token;
    const next = kashidaWord(core);
    if (next !== core) stretched += 1;
    return head + next + tail;
  });
  if (stretched > 0) return out.join(" ");
  return kashidaRaw(text);
}


/**
 * قرار المالك (18 ديسمبر): التطويل اتشال من كل نص الجسم واللابلز والأزرار والبادجات
 * والجداول والميتا. بيفضل بس في العناوين الكبيرة (عنوان الصفحة وعناوين الهوم) واسم المنصة.
 * السبب: التطويل بيخلّي «بيبان» تتقري «يبيان» و«مفعّلة» تتقري «مقفلة» على 390.
 * الدوال القديمة (kashida/justify/kashidaTitle) اتسابت كأسماء بترجّع النص زي ما هو،
 * فأي مكان بينادي عليها بقى نظيف من غير ما يتغيّر كود الصفحات.
 */
export function kashida(text: string): string {
  void kashidaRaw;
  return text;
}
export function justify(text: string): string {
  void justifyRaw;
  return text;
}
export function kashidaTitle(text: string): string {
  void kashidaTitleRaw;
  return text;
}

/** نص الجسم واللابلز والأزرار: مدّة على حوالي تلتين الكلمات (كلمة من كل تلاتة بتفضل زي ما هي). */
export function bodyKashida(text: string): string {
  return justifyRaw(text);
}

export function displayKashida(text: string): string {
  return text
    .split(" ")
    .map((token) => {
      if (!token) return token;
      const { head, core, tail } = splitWord(token);
      return head + kashidaWord(core) + tail;
    })
    .join(" ");
}

export function displayTitle(text: string): string {
  const tokens = text.split(" ");
  let stretched = 0;
  const out = tokens.map((token) => {
    if (!token) return token;
    const { head, core, tail } = splitWord(token);
    if (Array.from(core).length < 4) return token;
    const next = kashidaWord(core);
    if (next !== core) stretched += 1;
    return head + next + tail;
  });
  if (stretched > 0) return out.join(" ");
  return displayKashida(text);
}
