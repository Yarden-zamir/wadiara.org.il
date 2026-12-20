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
    logo: ImageAsset;
    headerPattern: ImageAsset;
    footerPattern: ImageAsset;
  };
  contact: {
    orgNameHe: string;
    orgNameAr: string;
    email: string;
    phone: string;
    phoneHref: string;
    whatsappNumber: string;
    facebookHref: string;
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
  legacyPaths?: string[];
}

export interface LocalizedText {
  name: string;
  paragraphs: string[];
}

export interface Business {
  slug: string;
  category: string;
  address: { he: string; ar: string };
  phone: string;
  email: string;
  website: string;
  lat?: number | null;
  lng?: number | null;
  photos: ImageAsset[];
  he: LocalizedText;
  ar: LocalizedText;
  hasAr?: boolean;
  /** Listed only on the Arabic site (the Hebrew site had no page for it). */
  arOnly?: boolean;
  /** Shown in the home page's featured places. */
  featured?: boolean;
  legacyPaths?: string[];
}

export type EventKind = "tour" | "ramadan" | "festival";

export interface WadiEvent {
  slug: string;
  kind: EventKind;
  arOnly?: boolean;
  photos: ImageAsset[];
  he: { title: string; paragraphs: string[] };
  ar: { title: string; paragraphs: string[] };
  legacyPaths?: string[];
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
    upcoming: Upcoming[];
  };
  about: { he: TitledText; ar: TitledText };
  events: { he: { title: string; intro: string }; ar: { title: string; intro: string } };
  ramadan: { photos: ImageAsset[]; he: TitledText; ar: TitledText };
  partners: { items: Org[] };
  municipalities: { items: Org[] };
  accessibility: { he: TitledText; ar: TitledText };
  gallery: { photos: ImageAsset[] };
}
