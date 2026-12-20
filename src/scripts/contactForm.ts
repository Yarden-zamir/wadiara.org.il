import { loadKitshnSdk, submitCollectionRow } from "kitshn-cms/client";
import { PREVIEW_HOST_RE, whatsappLink } from "../lib/content";
import type { ClientStrings } from "./strings";

/** One row of the Active Site `inquiries` collection (see kitshn.recipe.ts). */
interface Inquiry {
  [field: string]: string | undefined;
  name: string;
  email: string;
  message: string;
  phone?: string;
  subject?: string;
  lang?: string;
  page?: string;
  status?: "new" | "replied" | "archived";
}

type Tone = "success" | "error" | "info";

const toneClass: Record<Tone, string> = {
  success: "rounded-xl border border-olive/40 bg-[#eef3e4] px-4 py-3 text-[1rem] text-olive-dark",
  error: "rounded-xl border border-[#d6a49c] bg-[#fbefed] px-4 py-3 text-[1rem] text-[#7a2a1f]",
  info: "rounded-xl border border-olive/25 bg-sage-light px-4 py-3 text-[1rem] text-ink",
};

function messageText(data: Inquiry, s: ClientStrings): string {
  return [
    `${s.whatsappHello} ${data.name}`,
    data.subject ? `${s.subject}: ${data.subject}` : "",
    data.message,
    data.phone ? `${s.phone}: ${data.phone}` : "",
    `${s.email}: ${data.email}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const isPreviewHost = () =>
  import.meta.env?.PUBLIC_CMS_PREVIEW === "1" || (typeof location !== "undefined" && PREVIEW_HOST_RE.test(location.hostname));

/** Wires every contact form on the page and returns a hook to re-sync WhatsApp fallback links after CMS hydration. */
export function initInquiryForms(s: ClientStrings): () => void {
  const forms = document.querySelectorAll<HTMLFormElement>("[data-inquiry-form]");
  if (!forms.length) return () => {};
  // Load the client early on live hosts so the first submit is quick; skip on PR previews.
  if (!isPreviewHost()) void loadKitshnSdk();
  const syncers = [...forms].map((form) => initForm(form, s));
  const syncAll = () => {
    for (const sync of syncers) sync();
  };
  document.addEventListener("kcms:hydrated", syncAll);
  return syncAll;
}

function initForm(form: HTMLFormElement, s: ClientStrings): () => void {
  const status = form.querySelector<HTMLElement>("[data-form-status]");
  const submit = form.querySelector<HTMLButtonElement>("[data-submit]");
  const submitLabel = form.querySelector<HTMLElement>("[data-submit-label]");
  const fallback = form.querySelector<HTMLAnchorElement>("[data-whatsapp-fallback]");
  if (!status || !submit || !submitLabel) return () => {};

  // The CMS keeps these attributes current when the contact details are edited.
  const contact = () => ({ whatsapp: form.dataset.whatsapp ?? "", email: form.dataset.email ?? "" });

  const show = (tone: Tone, message: string, links: { label: string; href: string }[] = []) => {
    status.className = toneClass[tone];
    const text = document.createElement("p");
    text.textContent = message;
    status.replaceChildren(text);
    if (!links.length) return;
    const row = document.createElement("p");
    row.className = "mt-2 flex flex-wrap gap-x-4 gap-y-1 font-bold";
    for (const link of links) {
      const a = document.createElement("a");
      a.href = link.href;
      a.textContent = link.label;
      a.className = "underline underline-offset-4";
      if (link.href.startsWith("http")) {
        a.target = "_blank";
        a.rel = "noopener";
      }
      row.append(a);
    }
    status.append(row);
  };

  const read = (): Inquiry => {
    const values = new FormData(form);
    const get = (key: string) => String(values.get(key) ?? "").trim();
    const data: Inquiry = {
      name: get("name"),
      email: get("email"),
      message: get("message"),
      status: "new",
      lang: form.dataset.lang ?? s.lang,
      page: location.pathname,
    };
    for (const key of ["phone", "subject"] as const) {
      const value = get(key);
      if (value) data[key] = value;
    }
    return data;
  };

  const syncFallback = () => {
    if (!fallback) return;
    const data = read();
    const text = data.name || data.message ? messageText(data, s) : s.whatsappHello;
    fallback.dataset.waText = text;
    const href = whatsappLink(contact().whatsapp, text);
    if (href) fallback.href = href;
  };
  form.addEventListener("input", syncFallback);
  form.addEventListener("change", syncFallback);

  let sending = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;

    for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")) {
      field.setAttribute("aria-invalid", String(!field.checkValidity()));
    }
    if (!form.checkValidity()) {
      form.querySelector<HTMLElement>(":invalid")?.focus();
      show("error", s.invalidForm);
      return;
    }

    const data = read();
    const text = messageText(data, s);
    const fallbacks = [
      { label: s.viaWhatsapp, href: whatsappLink(contact().whatsapp, text) },
      { label: s.viaEmail, href: `mailto:${contact().email}?subject=${encodeURIComponent(data.subject ?? "wadiara.org.il")}&body=${encodeURIComponent(text)}` },
    ];

    // A bot filled the hidden field: answer as if sent, store nothing.
    if (String(new FormData(form).get("website") ?? "")) {
      form.reset();
      show("success", s.sent.replace("{name}", data.name));
      return;
    }

    // On isolated PR previews, do not submit to an ephemeral preview card; offer WhatsApp/email instead.
    if (isPreviewHost()) {
      show("error", s.unavailable, fallbacks);
      return;
    }

    sending = true;
    submit.disabled = true;
    submitLabel.textContent = s.sending;
    show("info", s.sending);
    try {
      const result = await submitCollectionRow("inquiries", data);
      if (result.ok) {
        form.reset();
        syncFallback();
        show("success", s.sent.replace("{name}", data.name));
      } else if (result.reason === "unavailable") show("error", s.unavailable, fallbacks);
      else if (result.reason === "rate_limited") show("error", s.rateLimited, fallbacks);
      else if (result.status === 413) show("error", s.tooLong);
      else if (result.status === 400) show("error", s.badInput, fallbacks);
      else if (typeof result.status === "number") show("error", s.failed, fallbacks);
      else show("error", s.unknown, fallbacks);
    } finally {
      sending = false;
      submit.disabled = false;
      submitLabel.textContent = s.send;
    }
  });
  return syncFallback;
}
