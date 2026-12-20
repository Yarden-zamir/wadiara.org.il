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
import { localePath } from "./i18n";
import type { Business, Category, Lang, Pages, Site, WadiEvent } from "./types";

export interface CmsContent {
  site: Site;
  pages: Pages;
  categories: { items: Category[] };
  businesses: { items: Business[] };
  events: { items: WadiEvent[] };
}

export const CMS_LOCALES = ["he", "ar"] as const;

export const TRUSTED_PREVIEW_ORIGINS = [
  "https://wadiara.yarden-zamir.com",
  "https://wadiara.org.il",
  "http://127.0.0.1:4321",
  "http://localhost:4321",
] as const;

export const PRODUCTION_ADMIN_URL = "https://wadiara.yarden-zamir.com/admin/";

const L = (he: string, en: string): Label => ({ he, en });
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

const CATEGORY_OPTIONS = [
  { value: "tour-guides", label: L("מורי הדרך שלנו", "Tour guides") },
  { value: "rural-hospitality", label: L("תוצרת כפרית וארוח ביתי", "Rural hospitality") },
  { value: "workshops-galleries", label: L("סדנאות וגלריות אמנות", "Workshops & galleries") },
  { value: "nature-trails", label: L("אתרים ומסלולים", "Nature & trails") },
  { value: "wellness", label: L("טיפולים וטיפוח", "Wellness") },
  { value: "restaurants-sweets", label: L("מסעדות ומתוקים", "Restaurants & sweets") },
  { value: "accommodation", label: L("מקומות לינה", "Accommodation") },
  { value: "heritage-culture", label: L("פעילות מורשת תרבות", "Heritage & culture") },
  { value: "other", label: L("עסקים נוספים", "Other") },
] as const;

const factsHelp = L(
  "שורה בצורה „תווית: ערך“ (למשל „עלות: 50 ש״ח“) מוצגת כפרט בטבלת הפרטים. שורה קצרה שמסתיימת בנקודתיים היא כותרת משנה.",
  "A „label: value“ line becomes a detail row. A short line ending with a colon is a subheading.",
);

const slugHelp = L(
  "אותיות לועזיות קטנות, ספרות ומקפים (^[a-z0-9][a-z0-9-]*$). משנים רק בפריט חדש.",
  "Lowercase ASCII letters, digits and dashes (^[a-z0-9][a-z0-9-]*$). Change only on new items.",
);

/** `he.title` + `he.paragraphs` and `ar.title` + `ar.paragraphs`. */
const titled = (help?: Label): FieldSchema => ({
  type: "bilingual",
  label: L("טקסט", "Text"),
  fields: [
    { key: "title", type: "text", label: L("כותרת", "Title"), required: true },
    { key: "paragraphs", type: "paragraphs", label: L("פסקאות", "Paragraphs"), ...(help ? { help } : {}) },
  ],
});
const titledText = titled();

const pageHeaderFields = (): FieldSchema[] => [
  text("titleHe", L("כותרת (עברית)", "Title (Hebrew)"), rtl),
  text("titleAr", L("כותרת (ערבית)", "Title (Arabic)"), rtl),
  textarea("leadHe", L("פתיח (עברית)", "Lead (Hebrew)"), { ...rtl, rows: 2 }),
  textarea("leadAr", L("פתיח (ערבית)", "Lead (Arabic)"), { ...rtl, rows: 2 }),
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
        image("logo", L("לוגו", "Logo")),
        {
          type: "bilingual",
          label: L("שם ותיאור", "Name and description"),
          fields: [
            { key: "name", type: "text", label: L("שם", "Name"), required: true },
            { key: "location", type: "text", label: L("יישוב", "Location") },
            { key: "paragraphs", type: "paragraphs", label: L("תיאור", "Description") },
          ],
        },
        { key: "phone", type: "phone", label: L("טלפון", "Phone") },
        { key: "email", type: "email", label: L("אימייל", "Email") },
        { key: "website", type: "url", label: L("אתר", "Website") },
      ],
    },
  ],
});

export const sections: SectionSchema[] = [
  {
    id: "site",
    label: L("פרטי האתר", "Site details"),
    description: L("שם, לוגו, דוגמאות הרקע, פרטי ההתקשרות, הסרטון והמפה.", "Name, logo, patterns, contact, video and map."),
    page: "/",
    fields: [
      {
        key: "brand",
        type: "object",
        label: L("מיתוג", "Brand"),
        fields: [
          text("nameHe", L("שם (עברית)", "Name (Hebrew)"), { ...rtl, required: true }),
          text("nameAr", L("שם (ערבית)", "Name (Arabic)"), { ...rtl, required: true }),
          text("taglineHe", L("סלוגן (עברית)", "Tagline (Hebrew)"), rtl),
          text("taglineAr", L("סלוגן (ערבית)", "Tagline (Arabic)"), rtl),
          textarea("footerAboutHe", L("תיאור קצר בתחתית האתר (עברית)", "Footer blurb (Hebrew)"), { ...rtl, rows: 3 }),
          textarea("footerAboutAr", L("תיאור קצר בתחתית האתר (ערבית)", "Footer blurb (Arabic)"), { ...rtl, rows: 3 }),
          image("logo", L("לוגו (חותם עגול)", "Logo")),
          image("headerPattern", L("דוגמת הרקע העליונה", "Header pattern")),
          image("footerPattern", L("דוגמת הרקע התחתונה", "Footer pattern")),
        ],
      },
      {
        key: "contact",
        type: "object",
        label: L("פרטי התקשרות", "Contact"),
        fields: [
          text("orgNameHe", L("שם העמותה (עברית)", "Association (Hebrew)"), rtl),
          text("orgNameAr", L("שם העמותה (ערבית)", "Association (Arabic)"), rtl),
          { key: "email", type: "email", label: L("אימייל", "Email") },
          {
            key: "phone",
            type: "phone",
            label: L("טלפון", "Phone"),
            help: L("קישור החיוג (tel:) נגזר אוטומטית מהמספר.", "The tel: link is derived automatically from this number."),
          },
          {
            key: "whatsappNumber",
            type: "phone",
            label: L("מספר וואטסאפ", "WhatsApp number"),
            help: L("ספרות עם קידומת המדינה, למשל 972505835517 (או 050-…)", "Digits with country code, e.g. 972505835517"),
          },
          { key: "facebookHref", type: "url", label: L("עמוד הפייסבוק", "Facebook page") },
          text("facebookLabelHe", L("תווית קישור פייסבוק (עברית)", "Facebook link label (Hebrew)"), rtl),
          text("facebookLabelAr", L("תווית קישור פייסבוק (ערבית)", "Facebook link label (Arabic)"), rtl),
        ],
      },
      {
        key: "youtubeVideo",
        type: "object",
        label: L("הסרטון בדף הבית", "Home video"),
        fields: [
          {
            key: "id",
            type: "youtube",
            label: L("סרטון YouTube", "YouTube video"),
            help: L("קישור לסרטון או מזהה בן 11 תווים", "Link or 11-character id"),
          },
          text("titleHe", L("כותרת (עברית)", "Title (Hebrew)"), rtl),
          text("titleAr", L("כותרת (ערבית)", "Title (Arabic)"), rtl),
        ],
      },
      image("mapImage", L("מפת ואדי עארה", "Wadi Ara map"), { maxDim: 2400 }),
      { key: "mapGoogleHref", type: "url", label: L("קישור למפה ב-Google Maps", "Google Maps link") },
    ],
  },
  {
    id: "pages",
    label: L("עמודים", "Pages"),
    description: L(
      "דף הבית, סיורים ואירועים, לילות רמדאן, אודות, שותפים, רשויות, נגישות, הגלריה וצור קשר.",
      "Home, events, Ramadan, about, partners, municipalities, accessibility, gallery and contact.",
    ),
    page: "/",
    fields: [
      {
        key: "home",
        type: "object",
        label: L("דף הבית", "Home"),
        fields: [
          gallery("slides", L("מצגת התמונות הפנורמית", "Panorama slideshow"), {
            captions: false,
            maxDim: 2400,
            help: L("תמונות רחבות במיוחד (למשל 2000×487).", "Extra-wide photos, such as 2000×487."),
          }),
          text("sloganHe", L("סלוגן בסרט הצהוב (עברית)", "Slogan (Hebrew)"), rtl),
          text("sloganAr", L("סלוגן בסרט הצהוב (ערבית)", "Slogan (Arabic)"), rtl),
          textarea("introHe", L("פתיח (עברית)", "Intro (Hebrew)"), rtl),
          textarea("introAr", L("פתיח (ערבית)", "Intro (Arabic)"), rtl),
          text("upcomingTitleHe", L("כותרת אזור אירועים קרובים (עברית)", "Upcoming heading (Hebrew)"), rtl),
          text("upcomingTitleAr", L("כותרת אזור אירועים קרובים (ערבית)", "Upcoming heading (Arabic)"), rtl),
          {
            key: "upcoming",
            type: "list",
            label: L("סיורים ואירועים קרובים", "Upcoming"),
            itemNoun: L("פריט", "item"),
            itemLabel: "{locale}.title",
            defaultItem: () => ({ href: "", he: { title: "", text: "" }, ar: { title: "", text: "" } }),
            fields: [
              {
                type: "bilingual",
                label: L("טקסט", "Text"),
                fields: [
                  { key: "title", type: "text", label: L("כותרת", "Title"), required: true },
                  { key: "text", type: "textarea", label: L("תיאור קצר", "Short text"), rows: 3 },
                ],
              },
              {
                key: "href",
                type: "url",
                label: L("קישור", "Link"),
                help: L("למשל /events/… או https://… (ריק: ללא קישור)", "/events/… or https://…"),
              },
            ],
          },
          text("attractionsTitleHe", L("כותרת אזור אטרקציות (עברית)", "Attractions heading (Hebrew)"), rtl),
          text("attractionsTitleAr", L("כותרת אזור אטרקציות (ערבית)", "Attractions heading (Arabic)"), rtl),
          textarea("attractionsLeadHe", L("פתיח אטרקציות (עברית)", "Attractions lead (Hebrew)"), { ...rtl, rows: 2 }),
          textarea("attractionsLeadAr", L("פתיח אטרקציות (ערבית)", "Attractions lead (Arabic)"), { ...rtl, rows: 2 }),
          text("featuredTitleHe", L("כותרת מקומות מומלצים (עברית)", "Featured heading (Hebrew)"), rtl),
          text("featuredTitleAr", L("כותרת מקומות מומלצים (ערבית)", "Featured heading (Arabic)"), rtl),
          textarea("featuredLeadHe", L("פתיח מקומות מומלצים (עברית)", "Featured lead (Hebrew)"), { ...rtl, rows: 2 }),
          textarea("featuredLeadAr", L("פתיח מקומות מומלצים (ערבית)", "Featured lead (Arabic)"), { ...rtl, rows: 2 }),
          text("mapTitleHe", L("כותרת המפה (עברית)", "Map heading (Hebrew)"), rtl),
          text("mapTitleAr", L("כותרת המפה (ערבית)", "Map heading (Arabic)"), rtl),
        ],
      },
      {
        key: "events",
        type: "object",
        label: L("עמוד סיורים ואירועים", "Events page"),
        collapsed: true,
        fields: [
          {
            type: "bilingual",
            label: L("כותרת ופתיח", "Title and intro"),
            fields: [
              { key: "title", type: "text", label: L("כותרת", "Title") },
              { key: "intro", type: "textarea", label: L("פתיח", "Intro") },
            ],
          },
        ],
      },
      {
        key: "ramadan",
        type: "object",
        label: L("לילות רמדאן", "Ramadan nights"),
        collapsed: true,
        fields: [titledText, gallery("photos", L("תמונות", "Photos"))],
      },
      { key: "about", type: "object", label: L("אודות", "About"), collapsed: true, fields: [titledText] },
      org("partners", L("שותפים לדרך", "Partners"), L("שותף", "partner")),
      org("municipalities", L("רשויות שותפות", "Municipalities"), L("רשות", "municipality")),
      { key: "accessibility", type: "object", label: L("הצהרת נגישות", "Accessibility"), collapsed: true, fields: [titledText] },
      {
        key: "gallery",
        type: "object",
        label: L("גלריה", "Gallery"),
        collapsed: true,
        fields: [...pageHeaderFields(), gallery("photos", L("תמונות הגלריה", "Gallery photos"))],
      },
      {
        key: "contact",
        type: "object",
        label: L("צור קשר", "Contact"),
        collapsed: true,
        fields: [
          ...pageHeaderFields(),
          {
            key: "subjectsHe",
            type: "list",
            label: L("נושאי פנייה בטופס (עברית)", "Inquiry topics (Hebrew)"),
            itemNoun: L("נושא", "topic"),
            of: { type: "text", dir: "rtl" },
          },
          {
            key: "subjectsAr",
            type: "list",
            label: L("נושאי פנייה בטופס (ערבית)", "Inquiry topics (Arabic)"),
            itemNoun: L("נושא", "topic"),
            of: { type: "text", dir: "rtl" },
          },
        ],
      },
    ],
  },
  {
    id: "categories",
    label: L("קטגוריות", "Categories"),
    description: L("שמות, תיאורים, צבעים וסמלים של קטגוריות האטרקציות.", "Attraction category names, colors and icons."),
    page: "/attractions/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("קטגוריות", "Categories"),
        itemNoun: L("קטגוריה", "category"),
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
          text("slug", L("מזהה לכתובת", "Slug"), {
            ...ltr,
            required: true,
            maxLength: 80,
            help: L(
              "אותיות לועזיות קטנות ומקפים (^[a-z0-9][a-z0-9-]*$). קטגוריה חדשה מקבלת עמוד רק אחרי הבנייה הבאה.",
              "Lowercase ASCII letters and dashes. New categories get a page on the next build.",
            ),
          }),
          {
            type: "bilingual",
            label: L("שם ותיאור", "Name and description"),
            fields: [
              { key: "name", type: "text", label: L("שם", "Name"), required: true },
              { key: "description", type: "textarea", label: L("תיאור קצר", "Short description"), rows: 2 },
            ],
          },
          text("color", L("צבע", "Color"), { ...ltr, help: L("בפורמט #RRGGBB", "#RRGGBB") }),
          image("icon", L("סמל", "Icon")),
          image("bigIcon", L("סמל גדול", "Large icon")),
        ],
      },
    ],
  },
  {
    id: "businesses",
    label: L("מקומות ועסקים", "Places"),
    description: L(
      "כל המקומות בואדי: טקסט, תמונות ופרטי קשר. מקום חדש מופיע בכתובת /attractions/<קטגוריה>/<מזהה>/.",
      "Every place. A new place appears at /attractions/<category>/<slug>/.",
    ),
    page: "/attractions/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("מקומות", "Places"),
        itemNoun: L("מקום", "place"),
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
          he: { name: "מקום חדש", paragraphs: [] },
          ar: { name: "مكان جديد", paragraphs: [] },
          featured: false,
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "Slug"), {
            ...ltr,
            required: true,
            maxLength: 80,
            help: slugHelp,
          }),
          {
            key: "category",
            type: "select",
            label: L("קטגוריה", "Category"),
            options: CATEGORY_OPTIONS,
          },
          {
            type: "bilingual",
            label: L("שם ותיאור", "Name and description"),
            fields: [
              { key: "name", type: "text", label: L("שם", "Name"), required: true },
              { key: "paragraphs", type: "paragraphs", label: L("תיאור", "Description"), help: factsHelp },
            ],
          },
          gallery("photos", L("תמונות", "Photos")),
          {
            key: "address",
            type: "bilingual",
            label: L("כתובת", "Address"),
          },
          {
            key: "hours",
            type: "bilingual",
            label: L("שעות פעילות", "Opening hours"),
          },
          text("phone", L("טלפון", "Phone"), {
            ...ltr,
            help: L("אפשר כמה מספרים מופרדים בפסיק או הערות (כגון פקס / שמות).", "Several numbers or notes, comma separated."),
          }),
          {
            key: "whatsapp",
            type: "phone",
            label: L("וואטסאפ", "WhatsApp"),
            help: L("מספר וואטסאפ ישיר של המקום (למשל 050-… או 97250…)", "Direct WhatsApp number (e.g. 050-… or 97250…)"),
          },
          text("email", L("אימייל", "Email"), {
            ...ltr,
            help: L("אפשר כמה כתובות מופרדות בפסיק.", "Multiple addresses, comma separated."),
          }),
          { key: "website", type: "url", label: L("אתר", "Website") },
          { key: "facebook", type: "url", label: L("פייסבוק", "Facebook") },
          { key: "instagram", type: "url", label: L("אינסטגרם", "Instagram") },
          { key: "lat", type: "number", label: L("קו רוחב (lat)", "Latitude") },
          { key: "lng", type: "number", label: L("קו אורך (lng)", "Longitude") },
          { key: "featured", type: "boolean", label: L("מוצג ב„מקומות שכדאי להכיר“ בדף הבית", "Featured on home") },
          { key: "arOnly", type: "boolean", label: L("מוצג באתר הערבי בלבד", "Arabic site only") },
        ],
      },
    ],
  },
  {
    id: "events",
    label: L("סיורים ואירועים", "Events"),
    description: L(
      "סיורים, לילות רמדאן ופסטיבלים. אירוע חדש מופיע בכתובת /events/<מזהה>/.",
      "Tours, Ramadan nights and festivals. A new event appears at /events/<slug>/.",
    ),
    page: "/events/",
    fields: [
      {
        key: "items",
        type: "list",
        label: L("אירועים", "Events"),
        itemNoun: L("אירוע", "event"),
        itemLabel: "{locale}.title",
        itemImage: "photos[0]",
        uniqueKey: "slug",
        filterBy: "kind",
        defaultItem: () => ({
          slug: `event-${Date.now().toString(36)}`,
          kind: "tour",
          date: "",
          location: { he: "", ar: "" },
          price: "",
          registrationUrl: "",
          photos: [],
          he: { title: "סיור חדש", paragraphs: [] },
          ar: { title: "جولة جديدة", paragraphs: [] },
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "Slug"), { ...ltr, required: true, maxLength: 80, help: slugHelp }),
          {
            key: "kind",
            type: "select",
            label: L("סוג", "Kind"),
            options: [
              { value: "tour", label: L("סיור", "Tour") },
              { value: "ramadan", label: L("לילות רמדאן", "Ramadan night") },
              { value: "festival", label: L("פסטיבל / מפגש", "Festival") },
            ],
          },
          titled(factsHelp),
          text("date", L("תאריך ושעה", "Date & time"), rtl),
          {
            key: "location",
            type: "bilingual",
            label: L("מיקום", "Location"),
          },
          text("price", L("מחיר", "Price"), rtl),
          { key: "registrationUrl", type: "url", label: L("קישור להרשמה", "Registration link") },
          gallery("photos", L("תמונות", "Photos")),
          { key: "arOnly", type: "boolean", label: L("מוצג באתר הערבי בלבד", "Arabic site only") },
        ],
      },
    ],
  },
];

export const defaults = createEmptyStore(sections, { locales: CMS_LOCALES }) as unknown as CmsContent;

export const collections: CollectionSchema[] = [
  {
    name: "inquiries",
    label: L("פניות", "Inquiries"),
    statusField: "status",
    statuses: ["new", "replied", "archived"],
    nameField: "name",
    emailField: "email",
    phoneField: "phone",
    messageField: "message",
    replySubject: L("תשובה לפנייתך — מרבד ירוק ואדי עארה", "Re: your inquiry — Green Tapestry Wadi Ara"),
    fields: [
      { key: "subject", label: L("נושא", "Subject") },
      { key: "email", label: L("אימייל", "Email"), format: "email" },
      { key: "phone", label: L("טלפון", "Phone"), format: "phone" },
      { key: "message", label: L("הודעה", "Message"), format: "multiline" },
      { key: "lang", label: L("שפה", "Language") },
      { key: "page", label: L("נשלח מהעמוד", "Sent from") },
    ],
  },
];

/** True on PR preview builds or `pr-<num>-*` preview hosts, where editing the preview card's empty SiteDO is disabled. */
export function isPreviewMode(): boolean {
  return (
    import.meta.env?.PUBLIC_CMS_PREVIEW === "1" ||
    (typeof location !== "undefined" && /^pr-\d+-/.test(location.hostname))
  );
}

/** The configuration shared by every page and the Studio. Renderers and `onHydrate` are added in the browser. */
export function cmsBaseConfig(lang: Lang) {
  return {
    siteName: "מרבד ירוק — ואדי עארה",
    // The editor UI speaks Hebrew; content is edited in Hebrew and Arabic side by side.
    locale: "he" as const,
    dir: "rtl" as const,
    locales: CMS_LOCALES,
    defaults,
    sections,
    collections,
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
