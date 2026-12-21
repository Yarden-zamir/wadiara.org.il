import type { Lang } from "./types";

/** Hebrew is the default language at `/`; Arabic lives at `/ar/`. Both are right-to-left. */
const defaultLang: Lang = "he";
export const langs: readonly Lang[] = ["he", "ar"];

/** `/about/` in Hebrew is `/ar/about/` in Arabic. `path` is the Hebrew path and starts with `/`. */
export function localePath(path: string, lang: Lang): string {
  if (lang === defaultLang || path.startsWith("#") || /^[a-z]+:/i.test(path)) return path;
  return path === "/" ? "/ar/" : `/ar${path}`;
}

/** The language of a page path: `/ar/...` is Arabic, every other path Hebrew. */
export function pathLang(pathname: string): Lang {
  return pathname === "/ar" || pathname.startsWith("/ar/") ? "ar" : defaultLang;
}

/** The Hebrew path of any page path: `/ar/about/` → `/about/`. */
export function basePath(pathname: string): string {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (path === "/ar/") return "/";
  return path.startsWith("/ar/") ? path.slice(3) : path;
}

/** The same page in the other language. */
export function counterpartPath(pathname: string, to: Lang): string {
  return localePath(basePath(pathname), to);
}

/**
 * The Arabic noun after a written count of places: plural أماكن for 0 and 3–10, accusative singular مكانًا for 11–99
 * and genitive singular مكان for round hundreds (100, 101, 102, 200…). 1 and 2 are written out by `placesCount`.
 */
function arPlacesNoun(n: number): string {
  const r = n % 100;
  if (n === 0 || (r >= 3 && r <= 10)) return "أماكن";
  return r >= 11 ? "مكانًا" : "مكان";
}

/** "N places" with number agreement: מקום אחד / 5 מקומות; مكان واحد / مكانان / 5 أماكن / 15 مكانًا. */
export function placesCount(lang: Lang, n: number): string {
  if (lang === "he") return n === 1 ? "מקום אחד" : `${n} מקומות`;
  if (n === 1) return "مكان واحد";
  if (n === 2) return "مكانان";
  return `${n} ${arPlacesNoun(n)}`;
}

/**
 * The directory's "showing N of TOTAL places" line, shared by the built page (DirectoryView) and the filter script
 * (src/scripts/directory.ts) so both use the same singular and plural forms.
 */
export function directoryCount(lang: Lang, shown: number, total: number): string {
  if (lang === "he") {
    if (shown === total) return total === 1 ? "מוצג מקום אחד" : `מוצגים כל ${total} המקומות`;
    return shown === 1 ? `מוצג מקום 1 מתוך ${total}` : `מוצגים ${shown} מתוך ${total} מקומות`;
  }
  if (shown === total) return total === 1 || total === 2 ? `يُعرض ${placesCount("ar", total)}` : `تُعرض كل الأماكن (${total})`;
  if (shown === 1 || shown === 2) return `يُعرض ${placesCount("ar", shown)} من ${total}`;
  return `تُعرض ${shown} من ${total} ${arPlacesNoun(total)}`;
}

export type NavKey = "home" | "attractions" | "events" | "ramadan" | "about" | "partners" | "gallery" | "contact";

/** The main navigation, in order. Paths are Hebrew; `localePath` makes the Arabic twin. */
export const navPaths: ReadonlyArray<readonly [NavKey, string]> = [
  ["home", "/"],
  ["attractions", "/attractions/"],
  ["events", "/events/"],
  ["ramadan", "/ramadan/"],
  ["about", "/about/"],
  ["partners", "/partners/"],
  ["gallery", "/gallery/"],
  ["contact", "/contact/"],
];

const he = {
  nav: {
    home: "דף הבית",
    attractions: "אטרקציות",
    events: "סיורים ואירועים",
    ramadan: "לילות רמדאן",
    about: "אודות",
    partners: "שותפים",
    gallery: "גלריה",
    contact: "צור קשר",
  },
  skip: "דילוג לתוכן",
  menu: "תפריט",
  openMenu: "פתיחת התפריט",
  closeMenu: "סגירת התפריט",
  mainNav: "ניווט ראשי",
  language: "שפה",
  slideshowLabel: "נופי ואדי עארה",
  upcomingTitle: "סיורים ואירועים קרובים",
  allEvents: "לכל הסיורים והאירועים",
  details: "לפרטים",
  attractionsTitle: "אטרקציות בואדי עארה",
  attractionsLead: "מורי דרך, אירוח כפרי, סדנאות, טבע, אוכל ומורשת — כל מה שהואדי מציע, במקום אחד.",
  places: (n: number) => placesCount("he", n),
  searchLabel: "חיפוש מקום",
  searchPlaceholder: "חפשו מקום, יישוב או חוויה…",
  searchButton: "חיפוש",
  allCategories: "כל הקטגוריות",
  categoryFilter: "סינון לפי קטגוריה",
  noResults: "לא נמצאו מקומות מתאימים. נסו מילה אחרת או קטגוריה אחרת.",
  clearFilters: "ניקוי הסינון",
  featuredTitle: "מקומות שכדאי להכיר",
  featuredLead: "אוכל מקומי, סדנאות, מורי דרך, אירוח וטבע — טעימה מהאנשים והמקומות של ואדי עארה.",
  allPlaces: "לכל המקומות",
  videoTitle: "שכנים של שלום",
  mapTitle: "מפת ואדי עארה",
  mapZoom: "הגדלת המפה",
  openInGoogleMaps: "פתיחה ב-Google Maps",
  contactTitle: "צרו קשר",
  contactLead: "רוצים לתכנן סיור, לארח קבוצה או להצטרף למרבד? כתבו לנו ונחזור אליכם.",
  name: "שם מלא",
  email: "אימייל",
  phone: "טלפון",
  subject: "נושא",
  message: "הודעה",
  send: "שליחת הפנייה",
  sending: "שולחים…",
  orWhatsapp: "או כתבו לנו בוואטסאפ",
  subjects: ["תכנון סיור לקבוצה", "אירוח וארוחה ביתית", "הצטרפות לעמותה", "שאלה כללית"],
  sent: (name: string) => `תודה ${name}! הפנייה התקבלה ונחזור אליכם בהקדם.`,
  invalidForm: "נא למלא שם מלא, כתובת אימייל תקינה והודעה.",
  unavailable: "לא הצלחנו להגיע לשרת הטפסים כרגע. הפרטים לא נשלחו — אפשר לשלוח אותם בלחיצה:",
  rateLimited: "נשלחו כמה פניות ברצף מהדפדפן הזה. נסו שוב בעוד כמה דקות, או שלחו עכשיו:",
  tooLong: "ההודעה ארוכה מדי. נא לקצר אותה ולנסות שוב.",
  badInput: "חלק מהפרטים לא תקינים. בדקו את השדות ונסו שוב, או שלחו בדרך אחרת:",
  failed: "הפנייה לא נשלחה בגלל תקלה זמנית. אפשר לנסות שוב, או לשלוח עכשיו:",
  unknown: "החיבור נקטע ולא ידוע אם הפנייה התקבלה. כדי לוודא, שלחו אותה גם כאן:",
  viaWhatsapp: "שליחה בוואטסאפ",
  viaEmail: "שליחה במייל",
  whatsappHello: "שלום מרבד ירוק,",
  footerAbout: "עמותת תיירות של תושבי ואדי עארה, יהודים וערבים, המקדמת תיירות משותפת, מפגש ושכנות טובה.",
  footerLinks: "קישורים",
  footerContact: "פרטי התקשרות",
  municipalities: "רשויות שותפות",
  accessibility: "הצהרת נגישות",
  facebook: "מרבד ירוק בפייסבוק",
  socialFacebook: "פייסבוק",
  instagram: "אינסטגרם",
  hours: "שעות פעילות",
  adminLogin: "כניסת מנהל",
  rights: "כל הזכויות שמורות",
  address: "כתובת",
  website: "אתר אינטרנט",
  navigate: "ניווט",
  googleMaps: "Google Maps",
  waze: "Waze",
  openPhoto: "הגדלת התמונה",
  morePlaces: "עוד מקומות בקטגוריה",
  contactPlace: "פרטי קשר",
  eventKinds: { tour: "סיורים", ramadan: "לילות רמדאן", festival: "פסטיבלים ומפגשים" },
  eventDate: "תאריך ושעה",
  eventLocation: "מיקום",
  eventPrice: "מחיר",
  eventRegisterLink: "להרשמה באתר",
  register: "להרשמה ולפרטים",
  ramadanEvents: "מפגשים בלילות רמדאן",
  festivalPages: "פסטיבלים ומפגשים מיוחדים",
  galleryTitle: "גלריה",
  galleryLead: "רגעים מהסיורים, מהמפגשים ומהנופים של ואדי עארה.",
  partnersTitle: "שותפים לדרך",
  partnersLead: "ארגונים, בתי ספר ומוסדות שאורגים איתנו את המרבד הירוק.",
  municipalitiesTitle: "רשויות שותפות",
  municipalitiesLead: "הרשויות המקומיות של ואדי עארה שותפות לפיתוח התיירות האזורית.",
  notFoundTitle: "הדף לא נמצא",
  notFoundText: "ייתכן שהקישור ישן — האתר התחדש. אפשר לחזור לדף הבית או לחפש מקום:",
  backHome: "לדף הבית",
  breadcrumbs: "פירורי לחם",
} as const;

type Strings = {
  [K in keyof typeof he]: (typeof he)[K] extends (...args: infer A) => string
    ? (...args: A) => string
    : (typeof he)[K] extends readonly string[]
      ? readonly string[]
      : (typeof he)[K] extends Record<string, string>
        ? { [P in keyof (typeof he)[K]]: string }
        : string;
};

const ar: Strings = {
  nav: {
    home: "الصفحة الرئيسية",
    attractions: "معالم سياحية",
    events: "مسارات وفعاليات",
    ramadan: "ليالي رمضان",
    about: "عن الجمعية",
    partners: "شركاء",
    gallery: "صور",
    contact: "اتصل بنا",
  },
  skip: "تخطي إلى المحتوى",
  menu: "القائمة",
  openMenu: "فتح القائمة",
  closeMenu: "إغلاق القائمة",
  mainNav: "التنقل الرئيسي",
  language: "اللغة",
  slideshowLabel: "مناظر وادي عارة",
  upcomingTitle: "مسارات وفعاليات قريبة",
  allEvents: "لكل المسارات والفعاليات",
  details: "للتفاصيل",
  attractionsTitle: "معالم سياحية في وادي عارة",
  attractionsLead: "مرشدون، ضيافة قروية، ورشات، طبيعة، طعام وتراث — كل ما يقدمه الوادي في مكان واحد.",
  places: (n: number) => placesCount("ar", n),
  searchLabel: "البحث عن مكان",
  searchPlaceholder: "ابحثوا عن مكان، بلدة أو تجربة…",
  searchButton: "بحث",
  allCategories: "كل الفئات",
  categoryFilter: "تصفية حسب الفئة",
  noResults: "لم نجد أماكن مطابقة. جربوا كلمة أخرى أو فئة أخرى.",
  clearFilters: "مسح التصفية",
  featuredTitle: "أماكن تستحق التعرف عليها",
  featuredLead: "طعام محلي، ورشات، مرشدون، ضيافة وطبيعة — لمحة عن ناس وأماكن وادي عارة.",
  allPlaces: "لكل الأماكن",
  videoTitle: "جيران السلام",
  mapTitle: "خريطة وادي عارة",
  mapZoom: "تكبير الخريطة",
  openInGoogleMaps: "فتح في خرائط Google",
  contactTitle: "اتصلوا بنا",
  contactLead: "تريدون تخطيط جولة، استضافة مجموعة أو الانضمام إلى النسيج؟ اكتبوا لنا وسنعود إليكم.",
  name: "الاسم الكامل",
  email: "البريد الإلكتروني",
  phone: "الهاتف",
  subject: "الموضوع",
  message: "الرسالة",
  send: "إرسال",
  sending: "جارٍ الإرسال…",
  orWhatsapp: "أو اكتبوا لنا في واتساب",
  subjects: ["تخطيط جولة لمجموعة", "ضيافة ووجبة بيتية", "الانضمام إلى الجمعية", "سؤال عام"],
  sent: (name: string) => `شكراً ${name}! وصلتنا رسالتك وسنعود إليك قريباً.`,
  invalidForm: "يرجى تعبئة الاسم الكامل وبريد إلكتروني صحيح والرسالة.",
  unavailable: "تعذّر الوصول إلى خادم النماذج حالياً. لم تُرسل التفاصيل — يمكن إرسالها بنقرة:",
  rateLimited: "أُرسلت عدة رسائل متتالية من هذا المتصفح. حاولوا بعد بضع دقائق، أو أرسلوا الآن:",
  tooLong: "الرسالة طويلة جداً. يرجى تقصيرها والمحاولة مجدداً.",
  badInput: "بعض التفاصيل غير صحيحة. تحققوا من الحقول وحاولوا مجدداً، أو أرسلوا بطريقة أخرى:",
  failed: "لم تُرسل الرسالة بسبب خلل مؤقت. يمكن المحاولة مجدداً، أو الإرسال الآن:",
  unknown: "انقطع الاتصال ولا نعرف إن وصلت الرسالة. للتأكد، أرسلوها هنا أيضاً:",
  viaWhatsapp: "إرسال عبر واتساب",
  viaEmail: "إرسال بالبريد",
  whatsappHello: "مرحباً النسيج الأخضر،",
  footerAbout: "جمعية سياحية لسكان وادي عارة، يهوداً وعرباً، تعزز السياحة المشتركة واللقاء وحسن الجوار.",
  footerLinks: "روابط",
  footerContact: "تفاصيل الاتصال",
  municipalities: "سلطات شريكة",
  accessibility: "بيان الإتاحة",
  facebook: "النسيج الأخضر في فيسبوك",
  socialFacebook: "فيسبوك",
  instagram: "إنستغرام",
  hours: "ساعات العمل",
  adminLogin: "دخول الإدارة",
  rights: "جميع الحقوق محفوظة",
  address: "العنوان",
  website: "موقع إلكتروني",
  navigate: "الوصول",
  googleMaps: "Google Maps",
  waze: "Waze",
  openPhoto: "تكبير الصورة",
  morePlaces: "أماكن أخرى في هذه الفئة",
  contactPlace: "تفاصيل الاتصال",
  eventKinds: { tour: "جولات", ramadan: "ليالي رمضان", festival: "مهرجانات ولقاءات" },
  eventDate: "التاريخ والوقت",
  eventLocation: "الموقع",
  eventPrice: "السعر",
  eventRegisterLink: "للتسجيل في الموقع",
  register: "للتسجيل والتفاصيل",
  ramadanEvents: "لقاءات ليالي رمضان",
  festivalPages: "مهرجانات ولقاءات خاصة",
  galleryTitle: "صور",
  galleryLead: "لحظات من الجولات واللقاءات ومناظر وادي عارة.",
  partnersTitle: "شركاء الطريق",
  partnersLead: "منظمات ومدارس ومؤسسات تنسج معنا النسيج الأخضر.",
  municipalitiesTitle: "سلطات شريكة",
  municipalitiesLead: "السلطات المحلية في وادي عارة شريكة في تطوير السياحة الإقليمية.",
  notFoundTitle: "الصفحة غير موجودة",
  notFoundText: "ربما الرابط قديم — الموقع تجدد. يمكنكم العودة إلى الصفحة الرئيسية أو البحث عن مكان:",
  backHome: "إلى الصفحة الرئيسية",
  breadcrumbs: "مسار التنقل",
};

const strings: Record<Lang, Strings> = { he, ar };

export const t = (lang: Lang): Strings => strings[lang];

/** Strings the browser scripts need, serialized into a `data-` attribute. */
export function clientStrings(lang: Lang) {
  const s = strings[lang];
  return {
    lang,
    send: s.send,
    sending: s.sending,
    sent: s.sent("{name}"),
    invalidForm: s.invalidForm,
    unavailable: s.unavailable,
    rateLimited: s.rateLimited,
    tooLong: s.tooLong,
    badInput: s.badInput,
    failed: s.failed,
    unknown: s.unknown,
    viaWhatsapp: s.viaWhatsapp,
    viaEmail: s.viaEmail,
    whatsappHello: s.whatsappHello,
    name: s.name,
    phone: s.phone,
    email: s.email,
    subject: s.subject,
  };
}
