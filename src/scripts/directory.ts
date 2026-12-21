import { searchText } from "../lib/content";
import { directoryCount } from "../lib/i18n";
import { pageLang, type ClientStrings } from "./strings";

/**
 * Points the HE/AR language switch at the other directory with the same valid `q` and `cat`, keeping any other
 * parameter its built address already has. The built address is remembered in `data-base-href`.
 */
function syncLanguageSwitch(query: string | undefined, category: string): void {
  for (const a of document.querySelectorAll<HTMLAnchorElement>("a[data-lang-switch]")) {
    a.dataset.baseHref ??= a.getAttribute("href") ?? "";
    const target = new URL(a.dataset.baseHref, location.href);
    if (target.origin !== location.origin) continue;
    if (query) target.searchParams.set("q", query);
    else target.searchParams.delete("q");
    if (category) target.searchParams.set("cat", category);
    else target.searchParams.delete("cat");
    a.setAttribute("href", `${target.pathname}${target.search}${target.hash}`);
  }
}

/**
 * The searchable, category-filterable directory (/attractions/). Filters the `[data-place]` cards of the grid by the
 * search box and the category chips, keeps `?q=` and `?cat=` in the address, and returns a `reapply` hook so
 * `onHydrate` re-filters whenever `businesses` or `categories` hydrates (including same-page Studio previews).
 */
export function initDirectory(s: ClientStrings): () => void {
  const lang = s.lang ?? pageLang();
  const root = document.querySelector<HTMLElement>("[data-directory]");
  const grid = document.querySelector<HTMLElement>("[data-directory-grid]");
  if (!root || !grid) return () => {};
  const input = root.querySelector<HTMLInputElement>("input[name=q]");
  const count = document.querySelector<HTMLElement>("[data-directory-count]");
  const empty = document.querySelector<HTMLElement>("[data-directory-empty]");
  const clear = document.querySelector<HTMLButtonElement>("[data-directory-clear]");

  const getChips = () => [...root.querySelectorAll<HTMLButtonElement>("[data-filter]")];
  const params = new URLSearchParams(location.search);
  let category = params.get("cat") ?? "";
  if (!getChips().some((chip) => chip.dataset.filter === category)) category = "";
  if (input) input.value = params.get("q") ?? "";

  const apply = () => {
    const chips = getChips();
    if (category && !chips.some((chip) => chip.dataset.filter === category)) category = "";
    const terms = searchText(input?.value ?? "").split(" ").filter(Boolean);
    const matchesTerm = (text: string, term: string): boolean => {
      if (text.includes(term)) return true;
      if (/^[\d+\-().]+$/.test(term)) {
        const digits = term.replace(/\D+/g, "");
        if (digits.length >= 4 && text.includes(digits)) return true;
      }
      return false;
    };
    const cards = [...grid.querySelectorAll<HTMLElement>("[data-place]")];
    let shown = 0;
    for (const card of cards) {
      const text = card.dataset.search ?? searchText(card.textContent ?? "");
      const visible = (!category || card.dataset.category === category) && terms.every((term) => matchesTerm(text, term));
      card.hidden = !visible;
      if (visible) shown++;
    }
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.filter === category));
    if (count) count.textContent = directoryCount(lang, shown, cards.length);
    if (empty) empty.hidden = shown > 0;
    const next = new URLSearchParams(location.search);
    const query = input?.value.trim() ?? "";
    if (query) next.set("q", query);
    else next.delete("q");
    if (category) next.set("cat", category);
    else next.delete("cat");
    const search = next.toString();
    history.replaceState(history.state, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
    syncLanguageSwitch(query, category);
  };

  root.addEventListener("submit", (event) => {
    event.preventDefault();
    apply();
    grid.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  input?.addEventListener("input", apply);
  // Event delegation so live-rebuilt category filter chips stay clickable after CMS hydration.
  root.addEventListener("click", (event) => {
    const chip = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-filter]");
    if (!chip || !root.contains(chip)) return;
    category = chip.dataset.filter ?? "";
    apply();
  });
  clear?.addEventListener("click", () => {
    category = "";
    if (input) input.value = "";
    apply();
    input?.focus();
  });
  document.addEventListener("kcms:hydrated", apply);
  apply();
  return apply;
}
