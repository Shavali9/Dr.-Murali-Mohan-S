// Clickable prototype only: nothing is sent or stored.
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const views = ["#signin", "#linking", "#portal", "#linked"];

function show(id) {
  views.forEach(v => { $(v).hidden = v !== id; });
  const inside = id === "#portal";
  $("#signout").hidden = !inside;
  $("#exit").hidden = inside;
  scrollTo(0, 0);
  $(id).querySelector(inside ? '[role="tabpanel"]:not([hidden]) h1' : "h1").focus({ preventScroll: true });
}

function fail(box, message, input) {
  box.textContent = message;
  box.hidden = !message;
  if (input) { input.setAttribute("aria-invalid", "true"); input.focus(); }
}

document.addEventListener("input", e => e.target.removeAttribute("aria-invalid"));

// Sign in
const signin = $("#signin");
signin.addEventListener("submit", e => {
  e.preventDefault();
  const { mobile, code } = signin.elements;
  const error = $("#signin-error");
  if (!/^[6-9]\d{9}$/.test(mobile.value)) return fail(error, "Enter a 10-digit mobile number.", mobile);
  if ($("#code-field").hidden) {
    $("#code-field").hidden = false;
    $("#signin-next").textContent = "Sign in";
    fail(error, "");
    return code.focus();
  }
  if (!/^\d{6}$/.test(code.value)) return fail(error, "Enter the 6-digit code.", code);
  fail(error, "");
  openTab("home");
  show("#portal");
});

$("#signout").addEventListener("click", () => location.reload());
$("#old-patient").addEventListener("click", () => show("#linking"));
$("#linking-back").addEventListener("click", () => show("#signin"));

const missing = form => [...form.querySelectorAll("[required]")].find(f => !f.value.trim());

$("#linking").addEventListener("submit", e => {
  e.preventDefault();
  const empty = missing(e.target);
  if (empty) return fail($("#linking-error"), "Fill in all three fields.", empty);
  show("#linked");
});

// Tabs
const tabs = $$('[role="tab"]');
function openTab(id, focus) {
  tabs.forEach(t => {
    const on = t.getAttribute("aria-controls") === id;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    $("#" + t.getAttribute("aria-controls")).hidden = !on;
  });
  $("#say").hidden = true;
  if (focus) $(`#${id} h1`).focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => openTab(t.getAttribute("aria-controls")));
  t.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    openTab(next.getAttribute("aria-controls"));
    next.focus();
  });
});

let timer;
document.addEventListener("click", e => {
  const go = e.target.closest("[data-go]");
  if (go) openTab(go.dataset.go, true);
  const say = e.target.closest("[data-say]");
  if (say) {
    $("#say").textContent = say.dataset.say;
    $("#say").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { $("#say").hidden = true; }, 5000);
  }
  if (e.target.closest("[data-pick]")) $("#upload").click();
});

// Each person sees only their own items, so switching also clears anything just entered.
function setPerson(who) {
  $$("[data-has]").forEach(el => { el.hidden = el.dataset.has !== who; });
  $("[data-name]").textContent = who === "self" ? "Sample Patient" : "Sample Parent";
  $$("#portal form").forEach(f => f.reset());
  $$(".receipt, #worse, #say").forEach(el => { el.hidden = true; });
  $("#uploads").replaceChildren();
  $("#requests").replaceChildren();
}
$("#person").addEventListener("change", e => setPerson(e.target.value));
setPerson("self");

function row(title, detail, bad) {
  const li = document.createElement("li");
  const box = document.createElement("div");
  const b = document.createElement("b");
  const span = document.createElement("span");
  b.textContent = title;
  span.textContent = detail;
  if (bad) span.className = "bad";
  box.append(b, span);
  li.append(box);
  return li;
}

$("#upload").addEventListener("change", e => {
  for (const file of e.target.files) {
    const ok = /\.(pdf|jpe?g|png|dcm|zip)$/i.test(file.name) && file.size <= 50 * 1024 * 1024;
    $("#uploads").append(row(file.name, ok ? "Added. Waiting for the care team to check it (simulated)" : "Not added: use PDF, JPG, PNG, DICOM or ZIP under 50 MB", !ok));
  }
  e.target.value = "";
});

function onSend(id, message, after) {
  const form = $(id);
  const receipt = form.querySelector(".receipt");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const empty = missing(form);
    const unpicked = form.elements.feel && !form.elements.feel.value;
    receipt.hidden = false;
    if (empty || unpicked) {
      receipt.textContent = unpicked ? "Choose how you feel first." : "Write a short message first.";
      (empty || form.elements.feel[0]).focus();
      return;
    }
    receipt.textContent = message;
    after?.(form);
    form.reset();
  });
}
onSend("#visit-form", "Request received. It is not a confirmed appointment until the care team replies.");
onSend("#checkin", "Check-in received. It is reviewed by the care team, not watched around the clock.");
onSend("#support-form", "Sent. You can follow its status below.", form =>
  $("#requests").append(row(`${form.elements.kind.value} request`, "Open · waiting for the care team")));
$("#checkin").addEventListener("change", e => {
  if (e.target.name === "feel") $("#worse").hidden = e.target.value !== "Worse";
});
