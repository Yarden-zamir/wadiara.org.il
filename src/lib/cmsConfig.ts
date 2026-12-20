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

const org = (key: string, label: Label, noun: Label): FieldSchema => ({
  key,
  type: "object",
  label,
  collapsed: true,
  fields: [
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
        text("phone", L("טלפון", "Phone"), ltr),
        text("email", L("אימייל", "Email"), ltr),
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
          text("email", L("אימייל", "Email"), ltr),
          text("phone", L("טלפון (לתצוגה)", "Phone (display)"), ltr),
          text("phoneHref", L("קישור חיוג", "Phone link"), { ...ltr, help: L("בפורמט tel:+972…", "tel:+972…") }),
          text("whatsappNumber", L("מספר וואטסאפ", "WhatsApp number"), {
            ...ltr,
            help: L("ספרות עם קידומת המדינה, למשל 972505835517", "Digits with country code"),
          }),
          { key: "facebookHref", type: "url", label: L("עמוד הפייסבוק", "Facebook page") },
        ],
      },
      {
        key: "youtubeVideo",
        type: "object",
        label: L("הסרטון בדף הבית", "Home video"),
        fields: [
          text("id", L("סרטון YouTube", "YouTube video"), { ...ltr, help: L("קישור לסרטון או מזהה בן 11 תווים", "Link or 11-character id") }),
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
      "דף הבית, סיורים ואירועים, לילות רמדאן, אודות, שותפים, רשויות, נגישות והגלריה.",
      "Home, events, Ramadan, about, partners, municipalities, accessibility and gallery.",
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
          { key: "introHe", type: "textarea", label: L("פתיח (עברית)", "Intro (Hebrew)"), ...rtl },
          { key: "introAr", type: "textarea", label: L("פתיח (ערבית)", "Intro (Arabic)"), ...rtl },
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
              text("href", L("קישור", "Link"), { ...ltr, help: L("למשל /events/… או https://… (ריק: ללא קישור)", "/events/… or https://…") }),
            ],
          },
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
        fields: [gallery("photos", L("תמונות הגלריה", "Gallery photos"))],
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
            help: L("אותיות לועזיות קטנות ומקפים. קטגוריה חדשה מקבלת עמוד רק אחרי הבנייה הבאה.", "New categories get a page on the next build."),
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
        defaultItem: () => ({
          slug: `place-${Date.now().toString(36)}`,
          category: "other",
          address: { he: "", ar: "" },
          phone: "",
          email: "",
          website: "",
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
            help: L("אותיות לועזיות קטנות, ספרות ומקפים. משנים רק במקום חדש.", "Lowercase letters, digits and dashes."),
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
          text("phone", L("טלפון", "Phone"), { ...ltr, help: L("אפשר כמה מספרים מופרדים בפסיק.", "Several numbers, comma separated.") }),
          text("email", L("אימייל", "Email"), ltr),
          { key: "website", type: "url", label: L("אתר", "Website") },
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
        defaultItem: () => ({
          slug: `event-${Date.now().toString(36)}`,
          kind: "tour",
          photos: [],
          he: { title: "סיור חדש", paragraphs: [] },
          ar: { title: "جولة جديدة", paragraphs: [] },
        }),
        fields: [
          text("slug", L("מזהה לכתובת", "Slug"), { ...ltr, required: true }),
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
