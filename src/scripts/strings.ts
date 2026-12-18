import type { clientStrings } from "../lib/i18n";

export type ClientStrings = ReturnType<typeof clientStrings>;

/** The page's UI strings, which BaseLayout serializes into `<body data-strings>`. */
export function pageStrings(): ClientStrings {
  try {
    return JSON.parse(document.body.dataset.strings ?? "{}") as ClientStrings;
  } catch {
    return {} as ClientStrings;
  }
}

export const pageLang = (): "he" | "ar" => (document.documentElement.lang === "ar" ? "ar" : "he");
