const buttons = [...document.querySelectorAll(".areas button")];
function select(button) {
  const levels = button.dataset.level.split(" ");
  buttons.forEach(b => b.setAttribute("aria-pressed", b === button));
  document.querySelectorAll("#atlas [data-part]").forEach(el => el.classList.toggle("on", levels.includes(el.dataset.part)));
}
buttons.forEach(b => ["click", "mouseenter", "focus"].forEach(e => b.addEventListener(e, () => select(b))));
select(document.querySelector('.areas button[aria-pressed="true"]'));

const menu = document.querySelector(".menu");
const nav = document.getElementById("nav");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
}
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => e.target.closest("a") && setMenu(false));
document.addEventListener("keydown", e => e.key === "Escape" && setMenu(false));

const tabs = [...document.querySelectorAll('[role="tab"]')];
function showTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => showTab(t));
  t.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    showTab(next);
    next.focus();
  });
});

// Reviews carousel: on phones CSS turns the grid into a swipe row; these controls step through it.
const track = document.querySelector(".reviews");
if (track) {
  const bar = document.createElement("div");
  bar.className = "carousel-bar";
  bar.innerHTML = '<button type="button" aria-label="Previous review">←</button><span></span><button type="button" aria-label="Next review">→</button>';
  track.after(bar);
  track.tabIndex = 0;
  track.setAttribute("role", "region");
  track.setAttribute("aria-label", "Patient reviews");
  const [prev, next] = bar.querySelectorAll("button");
  const count = bar.querySelector("span");
  const step = () => track.children.length > 1 ? track.children[1].offsetLeft - track.children[0].offsetLeft : track.clientWidth;
  const update = () => {
    const total = track.children.length;
    const i = Math.max(0, Math.min(total - 1, Math.round(track.scrollLeft / (step() || 1))));
    count.textContent = `${i + 1} of ${total}`;
    prev.disabled = i === 0;
    next.disabled = i >= total - 1;
  };
  prev.addEventListener("click", () => track.scrollBy({ left: -step() }));
  next.addEventListener("click", () => track.scrollBy({ left: step() }));
  track.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}

// Knowledge centre: search plus condition and type filters.
const query = document.getElementById("kq");
if (query) {
  const groups = [...document.querySelectorAll("[data-filter]")];
  const chosen = { topic: "all", type: "all" };
  const apply = () => {
    const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
    const items = [...document.querySelectorAll(".library [data-topic]")];
    let shown = 0;
    for (const item of items) {
      const text = `${item.textContent} ${item.dataset.keywords}`.toLowerCase();
      const match = (chosen.topic === "all" || item.dataset.topic.split(" ").includes(chosen.topic))
        && (chosen.type === "all" || item.dataset.type === chosen.type)
        && words.every(w => text.includes(w));
      item.hidden = !match;
      if (match) shown++;
    }
    document.getElementById("kcount").textContent = `${shown} of ${items.length} resources`;
    document.getElementById("knone").hidden = shown > 0;
  };
  const press = (group, value) => {
    chosen[group.dataset.filter] = value;
    group.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.value === value));
  };
  groups.forEach(g => g.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b) { press(g, b.dataset.value); apply(); }
  }));
  query.addEventListener("input", apply);
  document.getElementById("kreset").addEventListener("click", () => {
    query.value = "";
    groups.forEach(g => press(g, "all"));
    apply();
    query.focus();
  });
  apply();
}
