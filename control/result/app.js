"use strict";

const config = window.eventConfig;
const labels = config.text;
const el = id => document.getElementById(id);
const put = (id, value) => { el(id).textContent = value; };
document.querySelectorAll("[data-text]").forEach(node => {
  node.textContent = labels[node.dataset.text];
});

const start = Date.parse(config.startsAt);
const end = Date.parse(config.endsAt);
const opens = Date.parse(config.registrationOpensAt);
const validOpening = Number.isFinite(opens) && opens < start;
const format = (stamp, options) => new Intl.DateTimeFormat("ru-RU", {
  timeZone: config.timeZone, ...options
}).format(stamp);
const calendarDate = { day: "numeric", month: "long", year: "numeric" };
const wallTime = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
const full = stamp => format(stamp, { ...calendarDate, ...wallTime });
document.title = [config.title, config.city].join(" — ");
put("title", config.title);
put("city", config.city);
put("date", format(start, { day: "2-digit", month: "2-digit" }));
put("time", format(start, wallTime));
for (const id of ["date", "time"]) el(id).dateTime = config.startsAt;
el("date").setAttribute("aria-label", format(start, calendarDate));
const offset = new Intl.DateTimeFormat("en", {
  timeZone: config.timeZone, timeZoneName: "shortOffset"
}).formatToParts(start).find(part => part.type === "timeZoneName").value;
put("zone", offset.replace("GMT", "UTC"));
const year = format(start, { year: "numeric" });
put("year", year);
put("route", (labels.routeOrigins[config.route.from] ?? config.route.from) + " → " + config.route.to);
put("opens", validOpening ? full(opens) : labels.unknown);
put("starts", full(start));
put("place", config.place || config.city);
el("track").hidden = !validOpening;

const demo = new URLSearchParams(location.search).get("demo") === "1";
let snapshot = Date.parse(config.demoAt);
let anchor = null;
const now = () => demo ? snapshot + (anchor === null ? 0 : performance.now() - anchor) : Date.now();
el("demo").hidden = !demo;
put("play", labels.play);
el("play").onclick = () => {
  if (anchor === null) {
    anchor = performance.now();
    put("play", labels.pause);
  } else {
    snapshot = now();
    anchor = null;
    put("play", labels.resume);
  }
  render(false);
};

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const groups = labels.units.map(unit => {
  const group = document.createElement("span");
  group.className = "unit-group";
  const suffix = document.createElement("span");
  suffix.className = "unit";
  suffix.textContent = unit;
  group.append(suffix);
  el("digits").append(group);
  return group;
});
function half(side, value) {
  const node = document.createElement("span");
  node.className = "half " + side;
  const glyph = document.createElement("b");
  glyph.textContent = value;
  node.append(glyph);
  return node;
}
function paint(group, value, motion, intro) {
  const chars = String(value).padStart(2, "0");
  while (group.children.length - 1 > chars.length) group.firstChild.remove();
  Array.from(chars).forEach((ch, index) => {
    let digit = group.children[index];
    if (!digit.classList.contains("digit")) {
      digit = document.createElement("span");
      digit.className = "digit";
      group.insertBefore(digit, group.lastChild);
    }
    const old = digit.dataset.value;
    if (old === ch && !intro) return;
    digit.dataset.value = ch;
    digit.replaceChildren(half("upper", ch), half("lower", ch));
    if (motion && (old !== undefined || intro)) {
      const top = half("upper old", old ?? ch);
      const bottom = half("lower next", ch);
      if (intro) {
        top.style.animationDelay = index * 80 + groups.indexOf(group) * 160 + "ms";
        bottom.style.animationDelay = index * 80 + groups.indexOf(group) * 160 + 135 + "ms";
      }
      // Keep the previous lower face visible until the new face unfolds.
      const previousLower = half("lower", old ?? ch);
      digit.append(previousLower, top, bottom);
      bottom.onanimationend = () => { previousLower.remove(); top.remove(); bottom.remove(); };
    }
  });
}
let lastStamp;
let previousState;
let tick;
function render(animate = true, intro = false) {
  clearTimeout(tick);
  const stamp = now();
  const state = stamp >= end ? labels.ended : stamp >= start ? labels.active : labels.before;
  if (state !== previousState) {
    put("state", state);
    put("status", state);
    previousState = state;
  }
  el("year").hidden = year === format(stamp, { year: "numeric" });
  if (validOpening) {
    const ratio = Math.min(1, Math.max(0, (stamp - opens) / (start - opens)));
    el("track").classList.toggle("empty", ratio === 0);
    const width = ratio * 100 + "%";
    el("fill").style.width = width;
    el("track").style.setProperty("--position", width);
  }
  const remaining = Math.max(0, Math.ceil((start - stamp) / 1000));
  el("digits").hidden = stamp >= start;
  el("spoken").hidden = stamp >= start;
  if (stamp < start) {
    const values = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24,
      Math.floor(remaining / 60) % 60, remaining % 60];
    const motion = animate && !reduced.matches && !document.hidden &&
      (lastStamp === undefined || Math.abs(stamp - lastStamp) < 1600);
    values.forEach((value, index) => paint(groups[index], value, motion, intro && motion));
    put("spoken", values.map((value, index) => value + " " + labels.units[index]).join(" "));
  }
  lastStamp = stamp;
  if ((!demo || anchor !== null) && stamp < end) {
    const next = stamp < start ? start - (remaining - 1) * 1000 : end;
    tick = setTimeout(render, Math.max(1, Math.min(1000, Math.ceil(next - stamp))));
  }
}
document.addEventListener("visibilitychange", () => render(false));
window.addEventListener("pageshow", event => { if (event.persisted) render(false); });
render(true, !demo);

const form = document.querySelector("form");
const email = el("email");
email.placeholder = labels.placeholder;
el("marketing").hidden = !config.showMarketingConsent;
function refreshForm(message = labels.hint) {
  const valid = email.validity.valid;
  if (!valid) {
    form.querySelectorAll("[type=checkbox]").forEach(box => { box.checked = false; });
    form.querySelector(".policy").open = false;
  }
  el("consents").hidden = el("submit").hidden = !valid;
  el("submit").disabled = !valid || !el("agree").checked;
  email.removeAttribute("aria-invalid");
  put("hint", message);
}
email.addEventListener("input", () => refreshForm());
el("agree").addEventListener("change", () => refreshForm());
email.addEventListener("blur", () => {
  if (email.value && !email.validity.valid) {
    put("hint", labels.invalid);
    email.setAttribute("aria-invalid", "true");
  }
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (!email.validity.valid || !el("agree").checked) return;
  form.reset();
  refreshForm(labels.success);
  email.focus();
});
refreshForm();

const utc = stamp => new Date(stamp).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapeText = value => String(value).replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n")
  .replace(/,/g, "\\,").replace(/;/g, "\\;");
function foldLine(line) {
  const encoder = new TextEncoder();
  let bytes = 0;
  let output = "";
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      output += "\r\n ";
      bytes = 1;
    }
    output += char;
    bytes += size;
  }
  return output;
}
el("calendar").addEventListener("click", () => {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SitePrompt//Meeting//RU", "BEGIN:VEVENT",
    "UID:" + escapeText(config.calendarUid), "DTSTAMP:" + utc(Date.now()), "DTSTART:" + utc(start),
    "DTEND:" + utc(end), "SUMMARY:" + escapeText(config.title),
    "LOCATION:" + escapeText(config.place || config.city), "END:VEVENT", "END:VCALENDAR"
  ];
  const url = URL.createObjectURL(new Blob([lines.map(foldLine).join("\r\n") + "\r\n"], {
    type: "text/calendar;charset=utf-8"
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "meeting.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

