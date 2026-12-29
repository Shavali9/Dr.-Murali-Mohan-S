// Prototype only. Nothing leaves the browser: no upload, no SMS, no payment.
const form = document.getElementById("flow");
const steps = [...document.querySelectorAll(".step")];
const marks = [...document.querySelectorAll(".steps li")];
const errorBox = document.getElementById("error");
const back = document.getElementById("back");
const next = document.getElementById("next");
const files = new Map(); // id -> { file, problem, progress }
let current = 0;

const value = name => form.elements[name].value.trim();
const fieldOf = name => form.elements[name].closest("[data-show]");

function fail(message, input) {
  errorBox.textContent = message;
  errorBox.hidden = false;
  if (input) {
    input.setAttribute("aria-invalid", "true");
    input.focus();
  }
  return false;
}
function clearError() {
  errorBox.hidden = true;
  form.querySelectorAll("[aria-invalid]").forEach(el => el.removeAttribute("aria-invalid"));
}

function show(index) {
  current = index;
  clearError();
  steps.forEach((s, i) => (s.hidden = i !== index));
  marks.forEach((m, i) => {
    m.classList.toggle("done-step", i < index);
    m.toggleAttribute("aria-current", i === index);
  });
  back.hidden = index === 0;
  next.textContent = index === 4 ? "Pay and request opinion" : "Continue";
  if (index === 4) summarise();
  steps[index].querySelector("h1").focus({ preventScroll: true });
  scrollTo(0, 0);
}

const messages = {
  patient: "Enter the patient’s full name.",
  age: "Enter the patient’s age, from 0 to 120.",
  mobile: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.",
  code: "Enter the 6-digit code.",
  consent: "Tick the box to agree before you continue.",
  question: "Write the question you want answered.",
  symptoms: "Describe the main symptoms and when they started.",
};

function valid() {
  clearError();
  if (current === 0 && fieldOf("code").hidden) {
    const mobile = form.elements.mobile;
    if (!mobile.checkValidity()) return fail(messages.mobile, mobile);
    return fail("Select “Send code” to check your mobile number.", document.getElementById("send-code"));
  }
  for (const input of steps[current].querySelectorAll("input, textarea")) {
    const blank = input.required && input.type !== "checkbox" && !input.value.trim();
    if (blank || !input.checkValidity()) return fail(messages[input.name] || "Check this field.", input);
  }
  if (current === 0 && value("who") === "Family member" && !value("caregiver"))
    return fail("Enter your name and relationship to the patient.", form.elements.caregiver);
  if (current === 2) {
    const all = [...files.values()];
    if (all.some(f => !f.problem && f.progress < 100)) return fail("Wait for the files to finish.");
    if (!all.some(f => !f.problem) && !form.elements.later.checked)
      return fail("Add at least one file, or tick the box below to say you don’t have them.", document.getElementById("files"));
  }
  if (current === 3 && !form.elements.time?.value) return fail("Choose a day and a time.", form.querySelector("[name=time]"));
  return true;
}

// Step 1
form.elements.who.forEach(r => r.addEventListener("change", () => (fieldOf("caregiver").hidden = value("who") !== "Family member")));
document.getElementById("send-code").addEventListener("click", e => {
  clearError();
  const mobile = form.elements.mobile;
  if (!mobile.checkValidity() || !mobile.value) return fail(messages.mobile, mobile);
  fieldOf("code").hidden = false;
  e.target.textContent = "Send code again";
  form.elements.code.focus();
});
form.elements.mobile.addEventListener("input", () => {
  // a changed number must be checked again
  fieldOf("code").hidden = true;
  form.elements.code.value = "";
  document.getElementById("send-code").textContent = "Send code";
});

// Step 3
const list = document.getElementById("file-list");
const allowed = /\.(pdf|jpe?g|png|dcm|zip)$/i;

function drawFiles() {
  list.replaceChildren(...[...files].map(([id, f]) => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = f.file.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${f.file.name}`);
    remove.onclick = () => { files.delete(id); drawFiles(); };
    let state;
    if (f.problem || f.progress === 100) {
      state = document.createElement("span");
      state.className = f.problem ? "bad" : "ok";
      state.textContent = f.problem || "Added";
    } else {
      state = document.createElement("progress");
      state.max = 100;
      state.value = f.progress;
      state.setAttribute("aria-label", `Adding ${f.file.name}`);
    }
    li.append(name, remove, state);
    return li;
  }));
}

let fileId = 0;
document.getElementById("files").addEventListener("change", e => {
  clearError();
  for (const file of e.target.files) {
    const problem = !allowed.test(file.name) ? "This file type is not supported. Use PDF, JPG, PNG, DICOM or ZIP."
      : file.size > 50 * 1024 * 1024 ? "This file is over 50 MB. Send a smaller copy." : "";
    const id = ++fileId;
    const entry = { file, problem, progress: 0 };
    files.set(id, entry);
    if (!problem) {
      const timer = setInterval(() => {
        entry.progress = Math.min(100, entry.progress + 25);
        if (entry.progress === 100 || !files.has(id)) clearInterval(timer);
        drawFiles();
      }, 200);
    }
  }
  e.target.value = "";
  drawFiles();
});

// Step 4: sample slots on the next five weekdays
function pill(name, text) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "radio";
  input.name = name;
  input.value = text;
  label.append(input, text);
  return label;
}
const day = new Date();
for (let n = 0; n < 5; ) {
  day.setDate(day.getDate() + 1);
  if (day.getDay() === 0 || day.getDay() === 6) continue;
  document.getElementById("days").append(pill("day", day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })));
  n++;
}
["10:00 am", "11:30 am", "4:00 pm", "5:30 pm"].forEach(t => document.getElementById("times").append(pill("time", t)));
form.querySelector("[name=day]").checked = true;

// Step 5
const slot = () => `${value("day")}, ${value("time")} IST`;
function summarise() {
  const added = [...files.values()].filter(f => !f.problem).length;
  const rows = [
    ["Patient", `${value("patient")}, ${value("age")}`],
    ["Mobile", value("mobile")],
    ["Question", value("question")],
    ["Files", added ? `${added} added` : "To follow"],
    ["Time", slot()],
  ];
  document.getElementById("summary").replaceChildren(...rows.map(([k, v]) => {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = k;
    dd.textContent = v;
    row.append(dt, dd);
    return row;
  }));
}

back.addEventListener("click", () => show(current - 1));
form.addEventListener("submit", e => {
  e.preventDefault();
  if (!valid()) return;
  if (current < 4) return show(current + 1);

  next.disabled = back.disabled = true;
  next.textContent = "Processing…";
  setTimeout(() => {
    next.disabled = back.disabled = false;
    if (form.elements.fail.checked) {
      next.textContent = "Try payment again";
      return fail("The payment did not go through and you were not charged. Your answers are still here. Try again or choose another way to pay.");
    }
    document.getElementById("ref").textContent = "SO-DEMO-" + String(Date.now()).slice(-5);
    document.getElementById("when").textContent = slot();
    form.hidden = true;
    const done = steps[5];
    done.hidden = false;
    marks.forEach(m => { m.classList.add("done-step"); m.removeAttribute("aria-current"); });
    done.querySelector("h1").focus({ preventScroll: true });
    scrollTo(0, 0);
  }, 900);
});

show(0);
