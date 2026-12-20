/** Content types of the SiteDO CMS sections, shared by the Astro build (`data.ts`) and the CMS renderers (browser). */

export type Lang = "he" | "ar";

export interface ImageAsset {
  src: string;
  width?: number | null;
  height?: number | null;
  alt?: string;
  caption?: string;
  uploadId?: string;
}

export interface Site {
  brand: {
    nameHe: string;
    nameAr: string;
    taglineHe: string;
    taglineAr: string;
    footerAboutHe?: string;
    footerAboutAr?: string;
    logo: ImageAsset;
    headerPattern: ImageAsset;
    footerPattern: ImageAsset;
  };
  contact: {
    orgNameHe: string;
    orgNameAr: string;
    email: string;
    phone: string;
    phoneHref?: string;
    whatsappNumber: string;
    facebookHref: string;
    facebookLabelHe?: string;
    facebookLabelAr?: string;
  };
  youtubeVideo: { id: string; titleHe: string; titleAr: string };
  mapImage: ImageAsset;
  mapGoogleHref: string;
}

export interface Category {
  slug: string;
  color: string;
  icon: ImageAsset | null;
  bigIcon: ImageAsset | null;
  he: { name: string; description?: string };
  ar: { name: string; description?: string };
}

export interface LocalizedText {
  name: string;
  paragraphs: string[];
}

export interface Business {
  slug: string;
  category: string;
  address: { he: string; ar: string };
  hours?: { he?: string; ar?: string };
  phone: string;
  whatsapp?: string;
  email: string;
  website: string;
  facebook?: string;
  instagram?: string;
  lat?: number | null;
  lng?: number | null;
  photos: ImageAsset[];
  he: LocalizedText;
  ar: LocalizedText;
  /** Listed only on the Arabic site (the Hebrew site had no page for it). */
  arOnly?: boolean;
  /** Shown in the home page's featured places. */
  featured?: boolean;
}

export type EventKind = "tour" | "ramadan" | "festival";

/** A field stored as `{ he, ar }` (or a legacy plain string for backwards compatibility). */
export type MaybeLocalized = string | { he?: string; ar?: string };

export interface WadiEvent {
  slug: string;
  kind: EventKind;
  arOnly?: boolean;
  date?: MaybeLocalized;
  location?: { he?: string; ar?: string };
  price?: MaybeLocalized;
  registrationUrl?: string;
  photos: ImageAsset[];
  he: { title: string; paragraphs: string[] };
  ar: { title: string; paragraphs: string[] };
}

export interface Upcoming {
  href: string;
  he: { title: string; text: string };
  ar: { title: string; text: string };
}

export interface Org {
  logo: ImageAsset;
  website: string;
  phone: string;
  email: string;
  he: { name: string; location: string; paragraphs: string[] };
  ar: { name: string; location: string; paragraphs: string[] };
}

export interface TitledText {
  title: string;
  paragraphs: string[];
}

export interface Pages {
  home: {
    slides: ImageAsset[];
    sloganHe: string;
    sloganAr: string;
    introHe: string;
    introAr: string;
    upcomingTitleHe?: string;
    upcomingTitleAr?: string;
    upcoming: Upcoming[];
    attractionsTitleHe?: string;
    attractionsTitleAr?: string;
    attractionsLeadHe?: string;
    attractionsLeadAr?: string;
    featuredTitleHe?: string;
    featuredTitleAr?: string;
    featuredLeadHe?: string;
    featuredLeadAr?: string;
    mapTitleHe?: string;
    mapTitleAr?: string;
  };
  about: { he: TitledText; ar: TitledText };
  events: { he: { title: string; intro: string }; ar: { title: string; intro: string } };
  ramadan: { photos: ImageAsset[]; he: TitledText; ar: TitledText };
  partners: { titleHe?: string; titleAr?: string; leadHe?: string; leadAr?: string; items: Org[] };
  municipalities: { titleHe?: string; titleAr?: string; leadHe?: string; leadAr?: string; items: Org[] };
  accessibility: { he: TitledText; ar: TitledText };
  gallery: { titleHe?: string; titleAr?: string; leadHe?: string; leadAr?: string; photos: ImageAsset[] };
  contact?: {
    titleHe?: string;
    titleAr?: string;
    leadHe?: string;
    leadAr?: string;
    subjectsHe?: string[];
    subjectsAr?: string[];
  };
}
