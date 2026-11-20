// The onboarding form at /onboarding?t=TOKEN. Loads the order, shows the sections its package
// needs, uploads files straight to private storage (one signed URL per file, so big phone photos
// never pass through our server), keeps a draft on this device and sends the answers to
// /api/journey. Text from the server is only ever rendered with textContent or form values.
import { UPLOADS } from "./journey.js";
import { validateOnboarding } from "./onboarding-validation.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const token = new URLSearchParams(location.search).get("t") || "";
const form = $("#onboarding-form");
const draftKey = `veltra-onboarding-${token.slice(0, 12)}`;
const longDate = (iso) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${iso}T12:00:00Z`));
const sizeLabel = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

let project = null;
let sections = ["common"];
// Uploaded files this form keeps: path → { kind, name }.
const files = new Map();
let uploading = 0;

function showState(id) {
  for (const state of ["ob-loading", "ob-missing", "ob-done"]) $(`#${state}`).hidden = state !== id;
  form.hidden = id !== "form";
}

async function api(action, body) {
  const response = await fetch(`/api/journey?action=${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ t: token, ...body }),
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    const error = new Error(result.message || "Something went wrong. Please try again.");
    error.errors = result.errors;
    throw error;
  }
  return result;
}

// ── Fields ───────────────────────────────────────────────────────────────────
function setValue(name, value) {
  const inputs = $$(`[name="${CSS.escape(name)}"]`, form);
  for (const input of inputs) {
    if (input.type === "radio") input.checked = input.value === value;
    else if (input.type === "checkbox") input.checked = value === true || value === "on";
    else if (typeof value === "string") input.value = value;
  }
}

function collect() {
  const answers = {};
  for (const input of $$("input[name], textarea[name], select[name]", form)) {
    const { name } = input;
    if (!name || name.startsWith("crm") && (name.startsWith("crmDays.") || name.startsWith("crmService"))) continue;
    if (input.type === "radio") {
      if (input.checked) answers[name] = input.value;
    } else if (input.type === "checkbox") answers[name] = input.checked;
    else if (input.type !== "file") answers[name] = input.value;
  }
  answers.crmServices = $$(".service-row", form).map((row) => ({
    name: $('[name="crmServiceName"]', row).value,
    duration: $('[name="crmServiceDuration"]', row).value,
  }));
  answers.crmDays = {};
  for (const row of $$(".day-row", form)) {
    const key = row.dataset.day;
    answers.crmDays[key] = {
      open: $(`[name="crmDays.${key}.open"]`, row).checked,
      from: $(`[name="crmDays.${key}.from"]`, row).value,
      to: $(`[name="crmDays.${key}.to"]`, row).value,
    };
  }
  return answers;
}

function fill(answers) {
  for (const [name, value] of Object.entries(answers)) {
    if (name === "crmServices" || name === "crmDays" || name === "loginPassword") continue;
    setValue(name, value);
  }
  if (Array.isArray(answers.crmServices) && answers.crmServices.length) {
    $("#service-rows").replaceChildren();
    for (const row of answers.crmServices) addServiceRow(row);
  }
  if (answers.crmDays && typeof answers.crmDays === "object")
    for (const row of $$(".day-row", form)) {
      const key = row.dataset.day;
      const day = answers.crmDays[key];
      $(`[name="crmDays.${key}.open"]`, row).checked = Boolean(day && (day.open ?? true));
      if (day?.from) $(`[name="crmDays.${key}.from"]`, row).value = day.from;
      if (day?.to) $(`[name="crmDays.${key}.to"]`, row).value = day.to;
    }
  syncConditional();
  syncDays();
}

// Follow-up questions that only apply to one answer (e.g. "Do you have a website? Yes").
function syncConditional() {
  for (const block of $$("[data-when]", form)) {
    const [name, value] = block.dataset.when.split("=");
    block.hidden = $(`[name="${name}"]:checked`, form)?.value !== value;
  }
}
function syncDays() {
  for (const row of $$(".day-row", form)) {
    const open = $('input[type="checkbox"]', row).checked;
    row.classList.toggle("is-closed", !open);
    for (const time of $$('input[type="time"]', row)) time.disabled = !open;
  }
}

function addServiceRow(values = {}) {
  const row = $("#service-row").content.firstElementChild.cloneNode(true);
  $('[name="crmServiceName"]', row).value = values.name || "";
  $('[name="crmServiceDuration"]', row).value = values.duration || "";
  $(".service-remove", row).addEventListener("click", () => {
    row.remove();
    if (!$$(".service-row", form).length) addServiceRow();
    saveDraft();
  });
  $("#service-rows").append(row);
  return row;
}

// ── Errors ───────────────────────────────────────────────────────────────────
function clearErrors() {
  for (const error of $$(".field-error", form)) error.textContent = "";
  for (const input of $$("[aria-invalid]", form)) input.removeAttribute("aria-invalid");
}
function showErrors(errors) {
  let first = null;
  for (const [name, text] of Object.entries(errors)) {
    const error = $(`#ob-${CSS.escape(name)}-error`);
    if (error) error.textContent = text;
    const input = $(`[name="${CSS.escape(name)}"]`, form) || $(`#ob-${CSS.escape(name)} input, #ob-${CSS.escape(name)} select`, form);
    if (input) {
      input.setAttribute("aria-invalid", "true");
      first ||= input;
    }
  }
  first?.focus();
  first?.scrollIntoView({ block: "center", behavior: "smooth" });
}
function setMessage(text, kind = "") {
  const message = $("#ob-message");
  message.textContent = text;
  message.className = `form-message${kind ? ` ${kind}` : ""}`;
}

// ── Draft on this device (never the password) ────────────────────────────────
let draftTimer;
function saveDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    try {
      const { loginPassword, consent, ...answers } = collect();
      localStorage.setItem(draftKey, JSON.stringify({ answers, files: [...files.entries()] }));
    } catch {
      /* Private browsing or full storage: the form still works, just without a draft. */
    }
  }, 400);
}
function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey) || "null");
  } catch {
    return null;
  }
}
function clearDraft() {
  try {
    localStorage.removeItem(draftKey);
  } catch {
    /* nothing to clear */
  }
}

// ── Uploads ──────────────────────────────────────────────────────────────────
function renderFiles(kind) {
  const list = $(`#ob-${kind}-list`);
  const entries = [...files.entries()].filter(([, file]) => file.kind === kind);
  list.replaceChildren(
    ...entries.map(([path, file]) => {
      const item = document.createElement("li");
      item.className = "upload-item is-done";
      const name = Object.assign(document.createElement("span"), { className: "upload-name", textContent: file.name });
      const status = Object.assign(document.createElement("span"), { className: "upload-status", textContent: "Uploaded" });
      const remove = Object.assign(document.createElement("button"), {
        type: "button",
        className: "upload-remove",
        textContent: "Remove",
      });
      remove.setAttribute("aria-label", `Remove ${file.name}`);
      remove.addEventListener("click", () => {
        files.delete(path);
        renderFiles(kind);
        saveDraft();
      });
      item.append(name, status, remove);
      return item;
    }),
    ...$$(`.upload-item.is-busy[data-kind="${kind}"]`, list),
  );
  if (kind === "photos") {
    const count = entries.length;
    $("#ob-photos-hint").textContent =
      count === 0
        ? "Finished work, your team, your van or your premises. Please don’t include photos where customers can be identified."
        : count < 5
          ? `${count} added. We’d love 5 to 10, but send what you have. You can add more on WhatsApp later.`
          : `${count} added. Great, thank you.`;
  }
}

async function uploadOne(kind, file, list) {
  const item = document.createElement("li");
  item.className = "upload-item is-busy";
  item.dataset.kind = kind;
  const name = Object.assign(document.createElement("span"), { className: "upload-name", textContent: file.name });
  const status = Object.assign(document.createElement("span"), { className: "upload-status", textContent: "Uploading…" });
  const bar = Object.assign(document.createElement("progress"), { max: 100, value: 0 });
  bar.setAttribute("aria-label", `Uploading ${file.name}`);
  item.append(name, status, bar);
  list.append(item);
  uploading++;
  try {
    const type = file.type || (/\.(heic|heif)$/i.test(file.name) ? "image/heic" : "");
    if (!UPLOADS.types.test(type)) throw new Error("Please send photos (JPG, PNG, HEIC) or a PDF.");
    if (file.size > UPLOADS.maxBytes) throw new Error("This file is over 20 MB. Please send a smaller one, or send it on WhatsApp.");
    const { path, uploadUrl } = await api("upload", { kind, name: file.name, type, size: file.size });
    // XMLHttpRequest, because fetch can't report upload progress on a slow phone connection.
    await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("PUT", uploadUrl);
      request.setRequestHeader("x-upsert", "false");
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) bar.value = Math.round((event.loaded / event.total) * 100);
      };
      request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("The upload didn’t finish. Please try again.")));
      request.onerror = () => reject(new Error("The upload didn’t finish. Check your connection and try again."));
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", new File([file], file.name, { type }));
      request.send(body);
    });
    files.set(path, { kind, name: file.name });
    item.remove();
  } catch (error) {
    item.className = "upload-item is-error";
    bar.remove();
    status.textContent = error.message;
    const dismiss = Object.assign(document.createElement("button"), { type: "button", className: "upload-remove", textContent: "OK" });
    dismiss.addEventListener("click", () => item.remove());
    item.append(dismiss);
  } finally {
    uploading--;
    renderFiles(kind);
    saveDraft();
  }
}

function setupUpload(kind) {
  const input = $(`#ob-${kind}`);
  input.addEventListener("change", async () => {
    $(`#ob-${kind}-error`).textContent = "";
    const chosen = [...input.files];
    input.value = "";
    const room = UPLOADS[kind].max - [...files.values()].filter((file) => file.kind === kind).length;
    if (chosen.length > room)
      $(`#ob-${kind}-error`).textContent = room
        ? `We’ll take the first ${room}. Send any others on WhatsApp.`
        : `That’s the most we can take here (${UPLOADS[kind].max}). Send any others on WhatsApp.`;
    const list = $(`#ob-${kind}-list`);
    // Two at a time keeps a phone connection responsive.
    const queue = chosen.slice(0, Math.max(room, 0));
    const workers = Array.from({ length: Math.min(2, queue.length) }, async () => {
      while (queue.length) await uploadOne(kind, queue.shift(), list);
    });
    await Promise.all(workers);
  });
}

// ── Done ─────────────────────────────────────────────────────────────────────
function showDone(saved, { passwordDropped = false, focus = false } = {}) {
  if (saved.goLiveTarget) {
    $("#ob-golive-date").textContent = longDate(saved.goLiveTarget);
    $("#ob-golive").hidden = false;
  }
  $("#ob-password-note").hidden = !passwordDropped;
  showState("ob-done");
  if (focus) {
    $("#ob-done").focus();
    scrollTo({ top: 0, behavior: "smooth" });
  }
}

// ── Start ────────────────────────────────────────────────────────────────────
async function start() {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return showState("ob-missing");
  let result;
  try {
    const response = await fetch(`/api/journey?action=project&t=${encodeURIComponent(token)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    result = await response.json().catch(() => ({}));
    if (response.status === 404) return showState("ob-missing");
    if (!response.ok || !result.ok) throw new Error();
  } catch {
    $("#ob-missing-text").textContent = "We couldn’t load your form just now. Please refresh in a minute, or message us.";
    return showState("ob-missing");
  }
  project = result.project;
  sections = project.sections;

  $("#ob-package").textContent = project.package.name;
  $("#ob-reference").textContent = project.reference;
  $("#ob-order").hidden = false;
  $("#ob-test").hidden = !project.testMode;
  for (const link of [$("#ob-help-link"), $("#ob-done-book")])
    link.href = `${link.pathname}?type=${link.href.includes("help") ? "help" : "kickoff"}&ref=${encodeURIComponent(project.reference)}`;
  for (const block of $$("[data-section]", form)) block.hidden = !sections.includes(block.dataset.section);

  if (project.stage === "cancelled") {
    $("#ob-missing-text").textContent = "This order has been cancelled or refunded, so the form is closed. Message us if that’s not right.";
    return showState("ob-missing");
  }

  // Server answers first (a resubmission), then this device's unsent draft, then the order details.
  addServiceRow();
  setValue("business", project.customer.business);
  setValue("contactName", project.customer.name);
  setValue("email", project.customer.email);
  if (project.submittedAt) fill(project.answers);
  for (const file of project.files) files.set(file.path, { kind: file.kind, name: file.name });
  const draft = loadDraft();
  if (draft?.answers && !project.submittedAt) {
    fill(draft.answers);
    for (const [path, file] of draft.files || []) files.set(path, file);
  }
  if (project.hasPassword) {
    $("#ob-loginPassword").placeholder = "Saved. Leave blank to keep it.";
  }
  renderFiles("logo");
  renderFiles("photos");
  syncConditional();
  syncDays();

  if (project.submittedAt) showDone(project);
  else showState("form");
}

form.addEventListener("change", (event) => {
  if (event.target.type === "radio") syncConditional();
  if (event.target.closest(".day-row")) syncDays();
  saveDraft();
});
form.addEventListener("input", (event) => {
  const error = $(`#ob-${CSS.escape(event.target.name || "")}-error`);
  if (error) error.textContent = "";
  event.target.removeAttribute("aria-invalid");
  saveDraft();
});
$("#add-service").addEventListener("click", () => {
  $('[name="crmServiceName"]', addServiceRow()).focus();
});
$("#ob-edit").addEventListener("click", () => {
  showState("form");
  $("#ob-submit-label").textContent = "Send my updated details";
  form.querySelector("input, textarea")?.focus();
});
setupUpload("logo");
setupUpload("photos");

let sending = false;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (sending) return;
  clearErrors();
  setMessage("");
  if (uploading) return setMessage("Please wait for your photos to finish uploading.", "error");
  const answers = collect();
  const { errors, valid } = validateOnboarding(answers, sections);
  if (!valid) {
    showErrors(errors);
    return setMessage("Please check the questions marked in red.", "error");
  }
  sending = true;
  const submit = $("#ob-submit");
  submit.disabled = true;
  $("#ob-submit-label").textContent = "Sending…";
  try {
    const result = await api("submit", { answers, files: [...files.keys()] });
    project = result.project;
    clearDraft();
    $("#ob-loginPassword").value = "";
    showDone(result.project, { passwordDropped: result.passwordDropped, focus: true });
  } catch (error) {
    if (error.errors) showErrors(error.errors);
    setMessage(
      error.name === "TimeoutError" || error instanceof TypeError
        ? "We couldn’t send it. Check your connection and try again. Your answers are still here."
        : error.message,
      "error",
    );
  } finally {
    sending = false;
    submit.disabled = false;
    $("#ob-submit-label").textContent = project?.submittedAt ? "Send my updated details" : "Send my details";
  }
});

start();
