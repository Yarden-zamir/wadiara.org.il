import { searchText } from "../lib/content";
import type { ClientStrings } from "./strings";

/**
 * The searchable, category-filterable directory (/attractions/). Filters the `[data-place]` cards of the grid by the
 * search box and the category chips, keeps `?q=` and `?cat=` in the address, and returns a `reapply` hook so
 * `onHydrate` re-filters whenever `businesses` or `categories` hydrates (including same-page Studio previews).
 */
export function initDirectory(s: ClientStrings): () => void {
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
    if (count) {
      count.textContent =
        shown === cards.length
          ? s.showingAll.replace("{total}", String(cards.length))
          : s.showingSome.replace("{n}", String(shown)).replace("{total}", String(cards.length));
    }
    if (empty) empty.hidden = shown > 0;
    const next = new URLSearchParams(location.search);
    if (input?.value.trim()) next.set("q", input.value.trim());
    else next.delete("q");
    if (category) next.set("cat", category);
    else next.delete("cat");
    const query = next.toString();
    history.replaceState(history.state, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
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
