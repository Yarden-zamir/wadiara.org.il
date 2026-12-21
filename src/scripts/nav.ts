/** Class on `<html>` while a mobile drawer is open; locks the page behind it (separate from the lightbox's `kcms-lb-open`). */
const MENU_OPEN = "menu-open";

/** Locks background scroll while any drawer is open, and unlocks it once none is. */
function syncScrollLock(): void {
  document.documentElement.classList.toggle(MENU_OPEN, Boolean(document.querySelector("dialog[data-menu][open]")));
}

/** The mobile drawer: a `<dialog>` per header, opened by its menu button. */
export function initMenus(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-menu-open]")) {
    const menu = document.getElementById(button.dataset.menuOpen ?? "");
    if (!(menu instanceof HTMLDialogElement)) continue;
    button.addEventListener("click", () => {
      menu.showModal();
      button.setAttribute("aria-expanded", "true");
      syncScrollLock();
    });
    // Every way out (close button, Escape, a link, the backdrop, a wide window) ends in the dialog's `close` event.
    menu.addEventListener("close", () => {
      button.setAttribute("aria-expanded", "false");
      syncScrollLock();
    });
    menu.querySelector("[data-menu-close]")?.addEventListener("click", () => menu.close());
    menu.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-close-menu]")) return menu.close();
      // A click on the backdrop lands on the dialog itself, outside its box.
      const box = menu.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === menu && outside) menu.close();
    });
  }
  // A wide window shows the full navigation, so an open drawer has nothing to add.
  matchMedia("(min-width: 64rem)").addEventListener("change", (event) => {
    if (!event.matches) return;
    for (const menu of document.querySelectorAll<HTMLDialogElement>("dialog[data-menu][open]")) menu.close();
  });
  // A page restored from the back/forward cache keeps its classes: unlock it unless a drawer is really open.
  addEventListener("pageshow", syncScrollLock);
}
