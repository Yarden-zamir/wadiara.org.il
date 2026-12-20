/**
 * The kitshn-cms schema of wadiara.org.il: five authoritative sections stored in SiteDO (`cms`, plus versioned
 * public drafts in `cms_drafts` and agent proposals in `cms_submissions`), and the `inquiries` inbox.
 *
 * Defaults are derived structurally from the schema via `createEmptyStore` so no site copy is committed to Git
 * or bundled into client JavaScript. Built HTML comes from live `SiteDO` at build time (`src/lib/data.ts`).
 *
 * Content is bilingual: each item holds `he` and `ar` (the Studio shows both side by side). Refs on the pages
 * name the language explicitly, for example `businesses:items[slug=place-4a87dbae].ar.name`.
 */
import { createEmptyStore } from "kitshn-cms/fetch";
import type { CollectionSchema, FieldSchema, Label, SectionSchema } from "kitshn-cms/schema";
import { PREVIEW_HOST_RE } from "./content";
import { localePath, t } from "./i18n";
import type { Business, Category, Lang, Pages, Site, WadiEvent } from "./types";

export interface CmsContent {
  site: Site;
  pages: Pages;
  categories: { items: Category[] };
  businesses: { items: Business[] };
  events: { items: WadiEvent[] };
}

export const CMS_LOCALES = ["he", "ar"] as const;

const PROD_PREVIEW_ORIGINS = ["https://wadiara.org.il", "https://wadiara.yarden-zamir.com"] as const;
const DEV_PREVIEW_ORIGINS = [
  "https://wadiara.org.il",
  "https://wadiara.yarden-zamir.com",
  "http://127.0.0.1:4321",
  "http://localhost:4321",
] as const;

/** Localhost preview origins are allowed only under `astro dev`; production builds trust only live wadiara origins. */
export const TRUSTED_PREVIEW_ORIGINS: readonly string[] =
  typeof import.meta.env !== "undefined" && import.meta.env.DEV ? DEV_PREVIEW_ORIGINS : PROD_PREVIEW_ORIGINS;

export const PRODUCTION_ADMIN_URL = "https://wadiara.yarden-zamir.com/admin/";

const SLUG_PATTERN = "^[a-z0-9][a-z0-9-]*$";

const L = (he: string, ar: string, en: string): Label => ({ he, ar, en });
const ltr = { dir: "ltr" } as const;
const rtl = { dir: "rtl" } as const;
const text = (key: string, label: Label, extra: Record<string, unknown> = {}): FieldSchema =>
  ({ key, type: "text", label, ...extra }) as FieldSchema;
const textarea = (key: string, label: Label, extra: Record<string, unknown> = {}): FieldSchema =>
  ({ key, type: "textarea", label, ...extra }) as FieldSchema;
const image = (key: string, label: Label, extra: Record<string, unknown> = {}): FieldSchema =>
  ({ key, type: "image", label, ...extra }) as FieldSchema;
const gallery = (key: string, label: Label, extra: Record<string, unknown> = {}): FieldSchema =>
  ({ key, type: "gallery", label, ...extra }) as FieldSchema;

/** Fallback options used only when `categories.items` is empty (live options come dynamically via `optionsFrom`). */
const CATEGORY_OPTIONS = [
  { value: "tour-guides", label: L("מורי הדרך שלנו", "المرشدون السياحيون", "Tour guides") },
  { value: "rural-hospitality", label: L("תוצרת כפרית וארוח ביתי", "منتوج قروي وضيافة بيتية", "Rural hospitality") },
  { value: "workshops-galleries", label: L("סדנאות וגלריות אמנות", "ورشات ومعارض فنية", "Workshops & galleries") },
  { value: "nature-trails", label: L("אתרים ומסלולים", "مواقع ومسارات", "Nature & trails") },
  { value: "wellness", label: L("טיפולים וטיפוח", "علاجات وعناية", "Wellness") },
  { value: "restaurants-sweets", label: L("מסעדות ומתוקים", "مطاعم وحلويات", "Restaurants & sweets") },
  { value: "accommodation", label: L("מקומות לינה", "أماكن للمبيت", "Accommodation") },
  { value: "heritage-culture", label: L("פעילות מורשת תרבות", "تراث وثقافة", "Heritage & culture") },
  { value: "other", label: L("עסקים נוספים", "أماكن أخرى", "Other") },
] as const;

const factsHelp = L(
  "שורה בצורה „תווית: ערך“ (למשל „עלות: 50 ש״ח“) מוצגת כפרט בטבלת הפרטים. שורה קצרה שמסתיימת בנקודתיים היא כותרת משנה.",
  "السطر بصيغة «تسمية: قيمة» (مثل «التكلفة: 50 شيكل») يظهر كبند في جدول التفاصيل. السطر القصير الذي ينتهي بنقطتين يصبح عنواناً فرعياً.",
  "A „label: value“ line becomes a detail row. A short line ending with a colon is a subheading.",
);

const slugHelp = L(
  "אותיות באנגלית קטנות, ספרות ומקפים בלבד (לדוגמה: olive-tour). משנים רק בפריט חדש.",
  "أحرف إنجليزية صغيرة وأرقام وشرطات فقط (مثلاً: olive-tour). يُعدَّل للعناصر الجديدة فقط.",
  "Lowercase English letters, digits and hyphens only (e.g. olive-tour). Change only on new items.",
);

const categorySlugHelp = L(
  "אותיות באנגלית קטנות, ספרות ומקפים בלבד (לדוגמה: local-crafts). קטגוריה חדשה זמינה מיד בכתובת האתר.",
  "أحرف إنجليزية صغيرة وأرقام وشرطات فقط (مثلاً: local-crafts). الفئة الجديدة متاحة فوراً على رابط الموقع.",
  "Lowercase English letters, digits and hyphens only (e.g. local-crafts). New categories go live immediately.",
);

/** `he.title` + `he.paragraphs` and `ar.title` + `ar.paragraphs`. */
const titled = (help?: Label): FieldSchema => ({
  type: "bilingual",
  label: L("טקסט", "النص", "Text"),
  requireOneOf: true,
  fields: [
    { key: "title", type: "text", label: L("כותרת", "العنوان", "Title"), required: true },
    { key: "paragraphs", type: "paragraphs", label: L("פסקאות", "الفقرات", "Paragraphs"), ...(help ? { help } : {}) },
  ],
});
const titledText = titled();

const pageHeaderFields = (): FieldSchema[] => [
  text("titleHe", L("כותרת (עברית)", "العنوان (عبرية)", "Title (Hebrew)"), rtl),
  text("titleAr", L("כותרת (ערבית)", "العنوان (عربية)", "Title (Arabic)"), rtl),
  textarea("leadHe", L("פתיח (עברית)", "مقدمة (عبرية)", "Lead (Hebrew)"), { ...rtl, rows: 2 }),
  textarea("leadAr", L("פתיח (ערבית)", "مقدمة (عربية)", "Lead (Arabic)"), { ...rtl, rows: 2 }),
];

const org = (key: string, label: Label, noun: Label): FieldSchema => ({
  key,
  type: "object",
  label,
  collapsed: true,
  fields: [
    ...pageHeaderFields(),
    {
      key: "items",
      type: "list",
      label,
      itemNoun: noun,
      itemLabel: "{locale}.name",
      itemImage: "logo",
      defaultItem: () => ({
        logo: { src: "", alt: "" },
        website: "",
        phone: "",
        email: "",
        he: { name: "", location: "", paragraphs: [] },
        ar: { name: "", location: "", paragraphs: [] },
      }),
      fields: [
        image("logo", L("לוגו", "الشعار", "Logo")),
        {
          type: "bilingual",
          label: L("שם ותיאור", "الاسم والوصف", "Name and description"),
          requireOneOf: true,
          fields: [
            { key: "name", type: "text", label: L("שם", "الاسم", "Name"), required: true },
            { key: "location", type: "text", label: L("יישוב", "البلدة", "Location") },
            { key: "paragraphs", type: "paragraphs", label: L("תיאור", "الوصف", "Description") },
          ],
        },
        { key: "phone", type: "phone", label: L("טלפון", "الهاتف", "Phone") },
        { key: "email", type: "email", label: L("אימייל", "البريد الإلكتروني", "Email") },
        { key: "website", type: "url", label: L("אתר", "الموقع الإلكتروني", "Website") },
      ],
    },
  ],
});

const DEFAULT_SUBJECTS_HE = [...t("he").subjects];
const DEFAULT_SUBJECTS_AR = [...t("ar").subjects];

export const sections: SectionSchema[] = [
  {
    id: "site",
    label: L("פרטי האתר", "تفاصيل الموقع", "Site details"),
    description: L(
      "שם, לוגו, דוגמאות הרקע, פרטי ההתקשרות, הסרטון והמפה.",
      "الاسم والشعار ونقوش الخلفية وتفاصيل الاتصال والفيديو والخريطة.",
      "Name, logo, patterns, contact, video and map.",
    ),
    page: "/",
    fields: [
      {
        key: "brand",
        type: "object",
        label: L("מיתוג", "الهوية والشعار", "Brand"),
        fields: [
          text("nameHe", L("שם (עברית)", "الاسم (عبرية)", "Name (Hebrew)"), { ...rtl, required: true }),
          text("nameAr", L("שם (ערבית)", "الاسم (عربية)", "Name (Arabic)"), { ...rtl, required: true }),
          text("taglineHe", L("סלוגן (עברית)", "الشعار النصي (عبرية)", "Tagline (Hebrew)"), rtl),
          text("taglineAr", L("סלוגן (ערבית)", "الشعار النصي (عربية)", "Tagline (Arabic)"), rtl),
          textarea("footerAboutHe", L("תיאור קצר בתחתית האתר (עברית)", "نبذة قصيرة في تذييل الموقع (عبرية)", "Footer blurb (Hebrew)"), {
            ...rtl,
            rows: 3,
          }),
          textarea("footerAboutAr", L("תיאור קצר בתחתית האתר (ערבית)", "نبذة قصيرة في تذييل الموقع (عربية)", "Footer blurb (Arabic)"), {
            ...rtl,
            rows: 3,
          }),
          image("logo", L("לוגו (חותם עגול)", "الشعار الدائري", "Logo")),
          image("headerPattern", L("דוגמת הרקע העליונה", "زخرفة خلفية الرأس", "Header pattern")),
          image("footerPattern", L("דוגמת הרקע התחתונה", "زخرفة خلفية التذييل", "Footer pattern")),
        ],
      },
      {
        key: "contact",
        type: "object",
        label: L("פרטי התקשרות", "تفاصيل الاتصال", "Contact"),
        fields: [
          text("orgNameHe", L("שם העמותה (עברית)", "اسم الجمعية (عبرية)", "Association (Hebrew)"), rtl),
          text("orgNameAr", L("שם העמותה (ערבית)", "اسم الجمعية (عربية)", "Association (Arabic)"), rtl),
          { key: "email", type: "email", label: L("אימייל", "البريد الإلكتروني", "Email") },
          {
            key: "phone",
            type: "phone",
            label: L("טלפון", "الهاتف", "Phone"),
            help: L(
              "קישור החיוג (tel:) נגזר אוטומטית מהמספר.",
              "رابط الاتصال الهاتفي يُنشأ تلقائياً من هذا الرقم.",
              "The tel: link is derived automatically from this number.",
            ),
          },
          {
            key: "whatsappNumber",
            type: "phone",
            label: L("מספר וואטסאפ", "رقم واتساب", "WhatsApp number"),
            help: L(
              "ספרות עם קידומת המדינה, למשל 972505835517 (או 050-…)",
              "أرقام مع رمز الدولة، مثلاً 972505835517 (أو 050-…)",
              "Digits with country code, e.g. 972505835517",
            ),
          },
          { key: "facebookHref", type: "url", label: L("עמוד הפייסבוק", "صفحة فيسبوك", "Facebook page") },
          text("facebookLabelHe", L("תווית קישור פייסבוק (עברית)", "نص رابط فيسبوك (عبرية)", "Facebook link label (Hebrew)"), rtl),
          text("facebookLabelAr", L("תווית קישור פייסבוק (ערבית)", "نص رابط فيسبوك (عربية)", "Facebook link label (Arabic)"), rtl),
        ],
      },
      {
        key: "youtubeVideo",
        type: "object",
        label: L("הסרטון בדף הבית", "فيديو الصفحة الرئيسية", "Home video"),
        fields: [
          {
            key: "id",
            type: "youtube",
            label: L("סרטון YouTube", "فيديو YouTube", "YouTube video"),
            help: L(
              "קישור לסרטון או מזהה בן 11 תווים",
              "رابط الفيديو أو المعرّف المكوّن من 11 حرفاً",
              "Link or 11-character id",
            ),
          },
          text("titleHe", L("כותרת (עברית)", "العنوان (عبرية)", "Title (Hebrew)"), rtl),
          text("titleAr", L("כותרת (ערבית)", "العنوان (عربية)", "Title (Arabic)"), rtl),
        ],
      },
      image("mapImage", L("מפת ואדי עארה", "خريطة وادي عارة", "Wadi Ara map"), { maxDim: 2400 }),
      { key: "mapGoogleHref", type: "url", label: L("קישור למפה ב-Google Maps", "رابط خرائط Google", "Google Maps link") },
    ],
  },
  {
    id: "pages",
    label: L("עמודים", "الصفحات", "Pages"),
    description: L(
      "דף הבית, סיורים ואירועים, לילות רמדאן, אודות, שותפים, רשויות, נגישות, הגלריה וצור קשר.",
      "الصفحة الرئيسية، المسارات والفعاليات، ليالي رمضان، عن الجمعية، الشركاء، السلطات الشريكة، الإتاحة، الصور واتصل بنا.",
      "Home, events, Ramadan, about, partners, municipalities, accessibility, gallery and contact.",
    ),
    page: "/",
    fields: [
      {
        key: "home",
        type: "object",
        label: L("דף הבית", "الصفحة الرئيسية", "Home"),
        collapsed: true,
        fields: [
          gallery("slides", L("מצגת התמונות הפנורמית", "عرض الصور البانورامي", "Panorama slideshow"), {
            captions: false,
            maxDim: 2400,
            help: L(
              "תמונות רחבות במיוחד (למשל 2000×487).",
              "صور عريضة جداً (مثلاً 2000×487).",
              "Extra-wide photos, such as 2000×487.",
            ),
          }),
          text("sloganHe", L("סלוגן בסרט הצהוב (עברית)", "الشعار في الشريط الأصفر (عبرية)", "Slogan (Hebrew)"), rtl),
          text("sloganAr", L("סלוגן בסרט הצהוב (ערבית)", "الشعار في الشريط الأصفر (عربية)", "Slogan (Arabic)"), rtl),
          textarea("introHe", L("פתיח (עברית)", "مقدمة (عبرية)", "Intro (Hebrew)"), rtl),
          textarea("introAr", L("פתיח (ערבית)", "مقدمة (عربية)", "Intro (Arabic)"), rtl),
          text("upcomingTitleHe", L("כותרת אזור אירועים קרובים (עברית)", "عنوان قسم الفعاليات القريبة (عبرية)", "Upcoming heading (Hebrew)"), rtl),
          text("upcomingTitleAr", L("כותרת אזור אירועים קרובים (ערבית)", "عنوان قسم الفعاليات القريبة (عربية)", "Upcoming heading (Arabic)"), rtl),
          {
            key: "upcoming",
            type: "list",
            label: L("סיורים ואירועים קרובים", "مسارات وفعاليات قريبة", "Upcoming"),
            itemNoun: L("פריט", "بند", "item"),
            itemLabel: "{locale}.title",
            defaultItem: () => ({ href: "", he: { title: "", text: "" }, ar: { title: "", text: "" } }),
            fields: [
              {
                type: "bilingual",
                label: L("טקסט", "النص", "Text"),
                requireOneOf: true,
                fields: [
                  { key: "title", type: "text", label: L("כותרת", "العنوان", "Title"), required: true },
                  { key: "text", type: "textarea", label: L("תיאור קצר", "وصف قصير", "Short text"), rows: 3 },
                ],
              },
              {
                key: "href",
                type: "url",
                label: L("קישור", "الرابط", "Link"),
                help: L(
                  "למשל /events/… או https://… (ריק: ללא קישור)",
                  "مثلاً /events/… أو https://… (فارغ: بدون رابط)",
                  "/events/… or https://…",
                ),
              },
            ],
          },
          text("attractionsTitleHe", L("כותרת אזור אטרקציות (עברית)", "عنوان قسم المعالم السياحية (عبرية)", "Attractions heading (Hebrew)"), rtl),
          text("attractionsTitleAr", L("כותרת אזור אטרקציות (ערבית)", "عنوان قسم المعالم السياحية (عربية)", "Attractions heading (Arabic)"), rtl),
          textarea("attractionsLeadHe", L("פתיח אטרקציות (עברית)", "مقدمة المعالم السياحية (عبرية)", "Attractions lead (Hebrew)"), {
            ...rtl,
            rows: 2,
          }),
          textarea("attractionsLeadAr", L("פתיח אטרקציות (ערבית)", "مقدمة المعالم السياحية (عربية)", "Attractions lead (Arabic)"), {
            ...rtl,
            rows: 2,
          }),
          text("featuredTitleHe", L("כותרת מקומות מומלצים (עברית)", "عنوان الأماكن المميزة (عبرية)", "Featured heading (Hebrew)"), rtl),
          text("featuredTitleAr", L("כותרת מקומות מומלצים (ערבית)", "عنوان الأماكن المميزة (عربية)", "Featured heading (Arabic)"), rtl),
          textarea("featuredLeadHe", L("פתיח מקומות מומלצים (עברית)", "مقدمة الأماكن المميزة (عبرية)", "Featured lead (Hebrew)"), {
            ...rtl,
            rows: 2,
          }),
          textarea("featuredLeadAr", L("פתיח מקומות מומלצים (ערבית)", "مقدمة الأماكن المميزة (عربية)", "Featured lead (Arabic)"), {
            ...rtl,
            rows: 2,
          }),
          text("mapTitleHe", L("כותרת המפה (עברית)", "عنوان الخريطة (عبرية)", "Map heading (Hebrew)"), rtl),
          text("mapTitleAr", L("כותרת המפה (ערבית)", "عنوان الخريطة (عربية)", "Map heading (Arabic)"), rtl),
        ],
      },
      {
        key: "events",
        type: "object",
        label: L("עמוד סיורים ואירועים", "صفحة المسارات والفعاليات", "Events page"),
        collapsed: true,
        fields: [
          {
            type: "bilingual",
            label: L("כותרת ופתיח", "العنوان والمقدمة", "Title and intro"),
            fields: [
              { key: "title", type: "text", label: L("כותרת", "العنوان", "Title") },
              { key: "intro", type: "textarea", label: L("פתיח", "المقدمة", "Intro") },
            ],
          },
        ],
      },
      {
        key: "ramadan",
        type: "object",
        label: L("לילות רמדאן", "ليالي رمضان", "Ramadan nights"),
        collapsed: true,
        fields: [titledText, gallery("photos", L("תמונות", "الصور", "Photos"))],
      },
      { key: "about", type: "object", label: L("אודות", "عن الجمعية", "About"), collapsed: true, fields: [titledText] },
      org("partners", L("שותפים לדרך", "شركاء الطريق", "Partners"), L("שותף", "شريك", "partner")),
      org("municipalities", L("רשויות שותפות", "السلطات الشريكة", "Municipalities"), L("רשות", "سلطة محلية", "municipality")),
      {
        key: "accessibility",
        type: "object",
        label: L("הצהרת נגישות", "بيان الإتاحة", "Accessibility"),
        collapsed: true,
        fields: [titledText],
      },
      {
        key: "gallery",
        type: "object",
        label: L("גלריה", "معرض الصور", "Gallery"),
        collapsed: true,
        fields: [...pageHeaderFields(), gallery("photos", L("תמונות הגלריה", "صور المعرض", "Gallery photos"))],
      },
      {
        key: "contact",
        type: "object",
        label: L("צור קשר", "اتصل بنا", "Contact"),
        collapsed: true,
        fields: [
          ...pageHeaderFields(),
          {
            key: "subjectsHe",
            type: "list",
            label: L("נושאי פנייה בטופס (עברית)", "مواضيع التواصل في النموذج (عبرية)", "Inquiry topics (Hebrew)"),
            help: L(
              "האפשרויות ברשימת הנושאים בטופס צור קשר בעברית. אם הרשימה ריקה, יוצגו ארבעת הנושאים הקבועים.",
              "خيارات قائمة المواضيع في نموذج الاتصال بالعبرية. إذا كانت القائمة فارغة، تُعرض المواضيع الأربعة الافتراضية.",
              "Options in the Hebrew contact form dropdown. If empty, the four built-in topics are shown.",
            ),
            itemNoun: L("נושא", "موضوع", "topic"),
            default: DEFAULT_SUBJECTS_HE,
            of: { type: "text", dir: "rtl" },
          },
          {
            key: "subjectsAr",
            type: "list",
            label: L("נושאי פנייה בטופס (ערבית)", "مواضيع التواصل في النموذج (عربية)", "Inquiry topics (Arabic)"),
            help: L(
              "האפשרויות ברשימת הנושאים בטופס צור קשר בערבית. אם הרשימה ריקה, יוצגו ארבעת הנושאים הקבועים.",
              "خيارات قائمة المواضيع في نموذج الاتصال بالعربية. إذا كانت القائمة فارغة، تُعرض المواضيع الأربعة الافتراضية.",
              "Options in the Arabic contact form dropdown. If empty, the four built-in topics are shown.",
            ),
            itemNoun: L("נושא", "موضوع", "topic"),
            default: DEFAULT_SUBJECTS_AR,
            of: { type: "text", dir: "rtl" },
          },
        ],
      },
    ],
  },
  {
    id: "categories",
    label: L("קטגוריות", "الفئات", "Categories"),
    description: L(
      "שמות, תיאורים, צבעים וסמלים של קטגוריות האטרקציות.",
      "أسماء وأوصاف وألوان وأيقونات فئات المعالم السياحية.",
      "Attraction category names, colors and icons.",
    ),
    page: "/attractions/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("קטגוריות", "الفئات", "Categories"),
        itemNoun: L("קטגוריה", "فئة", "category"),
        itemLabel: "{locale}.name",
        itemImage: "icon",
        uniqueKey: "slug",
        defaultItem: () => ({
          slug: `category-${Date.now().toString(36)}`,
          color: "#678044",
          icon: null,
          bigIcon: null,
          he: { name: "", description: "" },
          ar: { name: "", description: "" },
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "معرّف الرابط", "Slug"), {
            ...ltr,
            required: true,
            maxLength: 80,
            pattern: SLUG_PATTERN,
            help: categorySlugHelp,
          }),
          {
            type: "bilingual",
            label: L("שם ותיאור", "الاسم والوصف", "Name and description"),
            requireOneOf: true,
            fields: [
              { key: "name", type: "text", label: L("שם", "الاسم", "Name"), required: true },
              { key: "description", type: "textarea", label: L("תיאור קצר", "وصف قصير", "Short description"), rows: 2 },
            ],
          },
          text("color", L("צבע", "اللون", "Color"), {
            ...ltr,
            help: L("בפורמט #RRGGBB", "بصيغة #RRGGBB", "#RRGGBB"),
          }),
          image("icon", L("סמל", "أيقونة", "Icon")),
          image("bigIcon", L("סמל גדול", "أيقونة كبيرة", "Large icon")),
        ],
      },
    ],
  },
  {
    id: "businesses",
    label: L("מקומות ועסקים", "الأماكن والأعمال", "Places"),
    description: L(
      "כל המקומות בואדי: טקסט, תמונות ופרטי קשר. מקום חדש מופיע מיד בכתובת /attractions/<קטגוריה>/<מזהה>/.",
      "جميع الأماكن في الوادي: النصوص والصور وتفاصيل الاتصال. يظهر المكان الجديد فوراً على /ar/attractions/<الفئة>/<المعرّف>/.",
      "Every place. A new place appears immediately at /attractions/<category>/<slug>/.",
    ),
    page: "/attractions/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("מקומות", "الأماكن", "Places"),
        itemNoun: L("מקום", "مكان", "place"),
        itemLabel: "{locale}.name",
        itemImage: "photos[0]",
        uniqueKey: "slug",
        filterBy: "category",
        defaultItem: () => ({
          slug: `place-${Date.now().toString(36)}`,
          category: "other",
          address: { he: "", ar: "" },
          hours: { he: "", ar: "" },
          phone: "",
          whatsapp: "",
          email: "",
          website: "",
          facebook: "",
          instagram: "",
          lat: null,
          lng: null,
          photos: [],
          he: { name: "", paragraphs: [] },
          ar: { name: "", paragraphs: [] },
          featured: false,
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "معرّف الرابط", "Slug"), {
            ...ltr,
            required: true,
            maxLength: 80,
            pattern: SLUG_PATTERN,
            help: slugHelp,
          }),
          {
            key: "category",
            type: "select",
            label: L("קטגוריה", "الفئة", "Category"),
            optionsFrom: { section: "categories", path: "items", valueKey: "slug", labelKey: "{locale}.name" },
            options: CATEGORY_OPTIONS,
          },
          {
            type: "bilingual",
            label: L("שם ותיאור", "الاسم والوصف", "Name and description"),
            requireOneOf: true,
            fields: [
              { key: "name", type: "text", label: L("שם", "الاسم", "Name"), required: true },
              { key: "paragraphs", type: "paragraphs", label: L("תיאור", "الوصف", "Description"), help: factsHelp },
            ],
          },
          gallery("photos", L("תמונות", "الصور", "Photos")),
          {
            key: "address",
            type: "bilingual",
            label: L("כתובת", "العنوان", "Address"),
          },
          {
            key: "hours",
            type: "bilingual",
            label: L("שעות פעילות", "ساعات العمل", "Opening hours"),
          },
          text("phone", L("טלפון", "الهاتف", "Phone"), {
            ...ltr,
            help: L(
              "אפשר כמה מספרים מופרדים בפסיק או הערות (כגון פקס / שמות).",
              "يمكن إدخال عدة أرقام مفصولة بفاصلة أو ملاحظات (مثل فاكس / أسماء).",
              "Several numbers or notes, comma separated.",
            ),
          }),
          {
            key: "whatsapp",
            type: "phone",
            label: L("וואטסאפ", "واتساب", "WhatsApp"),
            help: L(
              "מספר וואטסאפ ישיר של המקום (למשל 050-… או 97250…)",
              "رقم واتساب مباشر للمكان (مثلاً 050-… أو 97250…)",
              "Direct WhatsApp number (e.g. 050-… or 97250…)",
            ),
          },
          text("email", L("אימייל", "البريد الإلكتروني", "Email"), {
            ...ltr,
            help: L("אפשר כמה כתובות מופרדות בפסיק.", "يمكن إدخال عدة عناوين مفصولة بفاصلة.", "Multiple addresses, comma separated."),
          }),
          { key: "website", type: "url", label: L("אתר", "الموقع الإلكتروني", "Website") },
          { key: "facebook", type: "url", label: L("פייסבוק", "فيسبوك", "Facebook") },
          { key: "instagram", type: "url", label: L("אינסטגרם", "إنستغرام", "Instagram") },
          { key: "lat", type: "number", label: L("קו רוחב (lat)", "خط العرض (lat)", "Latitude") },
          { key: "lng", type: "number", label: L("קו אורך (lng)", "خط الطول (lng)", "Longitude") },
          {
            key: "featured",
            type: "boolean",
            label: L("מוצג ב„מקומות שכדאי להכיר“ בדף הבית", "يُعرض في «أماكن تستحق التعرف عليها» بالرئيسية", "Featured on home"),
          },
          { key: "arOnly", type: "boolean", label: L("מוצג באתר הערבי בלבד", "يُعرض في النسخة العربية فقط", "Arabic site only") },
        ],
      },
    ],
  },
  {
    id: "events",
    label: L("סיורים ואירועים", "المسارات والفعاليات", "Events"),
    description: L(
      "סיורים, לילות רמדאן ופסטיבלים. אירוע חדש מופיע מיד בכתובת /events/<מזהה>/.",
      "جولات وليالي رمضان ومهرجانات. تظهر الفعالية الجديدة فوراً على /ar/events/<المعرّف>/.",
      "Tours, Ramadan nights and festivals. A new event appears immediately at /events/<slug>/.",
    ),
    page: "/events/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("אירועים", "الفعاليات", "Events"),
        itemNoun: L("אירוע", "فعالية", "event"),
        itemLabel: "{locale}.title",
        itemImage: "photos[0]",
        uniqueKey: "slug",
        filterBy: "kind",
        defaultItem: () => ({
          slug: `event-${Date.now().toString(36)}`,
          kind: "tour",
          date: { he: "", ar: "" },
          location: { he: "", ar: "" },
          price: { he: "", ar: "" },
          registrationUrl: "",
          photos: [],
          he: { title: "", paragraphs: [] },
          ar: { title: "", paragraphs: [] },
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "معرّف الرابط", "Slug"), {
            ...ltr,
            required: true,
            maxLength: 80,
            pattern: SLUG_PATTERN,
            help: slugHelp,
          }),
          {
            key: "kind",
            type: "select",
            label: L("סוג", "النوع", "Kind"),
            options: [
              { value: "tour", label: L("סיור", "جولة", "Tour") },
              { value: "ramadan", label: L("לילות רמדאן", "ليالي رمضان", "Ramadan night") },
              { value: "festival", label: L("פסטיבל / מפגש", "مهرجان / لقاء", "Festival") },
            ],
          },
          titled(factsHelp),
          {
            key: "date",
            type: "bilingual",
            label: L("תאריך ושעה", "التاريخ والوقت", "Date & time"),
          },
          {
            key: "location",
            type: "bilingual",
            label: L("מיקום", "الموقع", "Location"),
          },
          {
            key: "price",
            type: "bilingual",
            label: L("מחיר", "السعر", "Price"),
          },
          { key: "registrationUrl", type: "url", label: L("קישור להרשמה", "رابط التسجيل", "Registration link") },
          gallery("photos", L("תמונות", "الصور", "Photos")),
          { key: "arOnly", type: "boolean", label: L("מוצג באתר הערבי בלבד", "يُعرض في النسخة العربية فقط", "Arabic site only") },
        ],
      },
    ],
  },
];

export const defaults = createEmptyStore(sections, { locales: CMS_LOCALES }) as unknown as CmsContent;

export const collections: CollectionSchema[] = [
  {
    name: "inquiries",
    label: L("פניות", "الرسائل", "Inquiries"),
    statusField: "status",
    statuses: ["new", "replied", "archived"],
    nameField: "name",
    emailField: "email",
    phoneField: "phone",
    messageField: "message",
    replySubject: L(
      "תשובה לפנייתך — מרבד ירוק ואדי עארה",
      "رد على رسالتك — النسيج الأخضر وادي عارة",
      "Re: your inquiry — Green Tapestry Wadi Ara",
    ),
    fields: [
      { key: "subject", label: L("נושא", "الموضوع", "Subject") },
      { key: "email", label: L("אימייל", "البريد الإلكتروني", "Email"), format: "email" },
      { key: "phone", label: L("טלפון", "الهاتف", "Phone"), format: "phone" },
      { key: "message", label: L("הודעה", "الرسالة", "Message"), format: "multiline" },
      { key: "lang", label: L("שפה", "اللغة", "Language") },
      { key: "page", label: L("נשלח מהעמוד", "أُرسلت من الصفحة", "Sent from") },
    ],
  },
];

const PREVIEW_PAGES: ReadonlyArray<{ readonly path: string; readonly label: Label }> = [
  { path: "/", label: L("דף הבית (עברית)", "الصفحة الرئيسية (عبرية)", "Home (HE)") },
  { path: "/ar/", label: L("דף הבית (ערבית)", "الصفحة الرئيسية (عربية)", "Home (AR)") },
  { path: "/attractions/", label: L("אטרקציות (עברית)", "معالم سياحية (عبرية)", "Attractions (HE)") },
  { path: "/ar/attractions/", label: L("אטרקציות (ערבית)", "معالم سياحية (عربية)", "Attractions (AR)") },
  { path: "/events/", label: L("סיורים ואירועים (עברית)", "مسارات وفعاليات (عبرية)", "Events (HE)") },
  { path: "/ar/events/", label: L("סיורים ואירועים (ערבית)", "مسارات وفعاليات (عربية)", "Events (AR)") },
  { path: "/ramadan/", label: L("לילות רמדאן (עברית)", "ليالي رمضان (عبرية)", "Ramadan nights (HE)") },
  { path: "/ar/ramadan/", label: L("לילות רמדאן (ערבית)", "ليالي رمضان (عربية)", "Ramadan nights (AR)") },
  { path: "/about/", label: L("אודות (עברית)", "عن الجمعية (عبرية)", "About (HE)") },
  { path: "/ar/about/", label: L("אודות (ערבית)", "عن الجمعية (عربية)", "About (AR)") },
  { path: "/partners/", label: L("שותפים (עברית)", "شركاء (عبرية)", "Partners (HE)") },
  { path: "/ar/partners/", label: L("שותפים (ערבית)", "شركاء (عربية)", "Partners (AR)") },
  { path: "/municipalities/", label: L("רשויות שותפות (עברית)", "سلطات شريكة (عبرية)", "Municipalities (HE)") },
  { path: "/ar/municipalities/", label: L("רשויות שותפות (ערבית)", "سلطات شريكة (عربية)", "Municipalities (AR)") },
  { path: "/gallery/", label: L("גלריה (עברית)", "معرض الصور (عبرية)", "Gallery (HE)") },
  { path: "/ar/gallery/", label: L("גלריה (ערבית)", "معرض الصور (عربية)", "Gallery (AR)") },
  { path: "/contact/", label: L("צור קשר (עברית)", "اتصل بنا (عبرية)", "Contact (HE)") },
  { path: "/ar/contact/", label: L("צור קשר (ערבית)", "اتصل بنا (عربية)", "Contact (AR)") },
];

/** True on PR preview builds or `pr-<num>-*` / `*-pr-<num>.*` preview hosts, where editing the preview card's empty SiteDO is disabled. */
export function isPreviewMode(): boolean {
  return (
    (typeof import.meta.env !== "undefined" && import.meta.env.PUBLIC_CMS_PREVIEW === "1") ||
    (typeof location !== "undefined" && PREVIEW_HOST_RE.test(location.hostname))
  );
}

/** The configuration shared by every page and the Studio. Renderers and `onHydrate` are added in the browser. */
export function cmsBaseConfig(lang: Lang) {
  const localizedSections =
    lang === "ar" ? sections.map((s) => (s.page ? { ...s, page: localePath(s.page, "ar") } : s)) : sections;
  const previewPages =
    lang === "ar"
      ? [...PREVIEW_PAGES.filter((p) => p.path.startsWith("/ar/")), ...PREVIEW_PAGES.filter((p) => !p.path.startsWith("/ar/"))]
      : PREVIEW_PAGES;
  return {
    siteName: lang === "ar" ? "النسيج الأخضر — وادي عارة" : "מרבד ירוק — ואדי עארה",
    locale: lang,
    dir: "rtl" as const,
    locales: CMS_LOCALES,
    defaults,
    sections: localizedSections,
    collections,
    previewPages,
    authoritative: true,
    storage: { kind: "collection" as const, collection: "cms" },
    drafts: {
      collection: "cms_drafts",
      submissionsCollection: "cms_submissions",
      param: "draft",
      schemaVersion: 1,
    },
    trustedPreviewOrigins: TRUSTED_PREVIEW_ORIGINS,
    productionAdminUrl: PRODUCTION_ADMIN_URL,
    previewMode: isPreviewMode(),
    live: false,
    adminPath: "/admin/",
    siteUrl: localePath("/", lang),
    phoneCountryCode: "972",
    images: { maxDim: 2000 },
  };
}
