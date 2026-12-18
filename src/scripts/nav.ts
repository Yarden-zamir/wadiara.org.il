/** The mobile drawer: a `<dialog>` per header, opened by its menu button. */
export function initMenus(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-menu-open]")) {
    const menu = document.getElementById(button.dataset.menuOpen ?? "");
    if (!(menu instanceof HTMLDialogElement)) continue;
    button.addEventListener("click", () => {
      menu.showModal();
      button.setAttribute("aria-expanded", "true");
    });
    menu.addEventListener("close", () => button.setAttribute("aria-expanded", "false"));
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
}
