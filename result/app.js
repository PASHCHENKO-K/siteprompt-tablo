(() => {
  "use strict";
  const config = window.eventConfig;
  const copy = config.text;
  const id = name => document.getElementById(name);
  const start = Date.parse(config.startsAt);
  const end = Date.parse(config.endsAt);

  document.querySelectorAll("[data-text]").forEach(node => {
    node.textContent = copy[node.dataset.text];
  });

  if (id("clock")) initCountdown();
  if (id("registration")) initRegistration();
  if (id("calendar")) initCalendar();

  function initCountdown() {
    const opening = openingStamp(config.registrationOpensAt);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const format = options => new Intl.DateTimeFormat("ru-RU", {
      timeZone: config.timeZone, ...options
    });
    const yearFormat = format({ year: "numeric" });
    const dayFormat = format({ day: "2-digit", month: "2-digit" });
    const timeFormat = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const dateWords = format({ day: "numeric", month: "long", year: "numeric" });
    const zonePart = format({ timeZoneName: "shortOffset" }).formatToParts(start)
      .find(part => part.type === "timeZoneName").value;
    const zone = zonePart.replace(/^GMT|^UTC/, "UTC");
    const validScale = Number.isFinite(opening) && opening < start;
    const clock = id("clock");
    const slots = [];
    let timer;
    let previousSecond;
    let previousYear;
    let state;

    id("date").textContent = dayFormat.format(start);
    id("date").dateTime = id("time").dateTime = config.startsAt;
    id("date").setAttribute("aria-label", dateWords.format(start));
    id("time").textContent = timeFormat.format(start);
    id("zone").textContent = zone;
    id("year").textContent = yearFormat.format(start);
    id("track").hidden = !validScale;

    function openingStamp(value) {
      const parts = typeof value === "string" &&
        /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.exec(value);
      if (!parts) return NaN;
      const day = new Date(parts[1] + "T00:00:00Z");
      if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== parts[1]) return NaN;
      return Date.parse(value);
    }

    function element(className) {
      const node = document.createElement("span");
      node.className = className;
      return node;
    }

    for (const label of copy.units) {
      const unit = element("unit");
      const digits = element("digits");
      const caption = element("unit-label");
      caption.textContent = label;
      unit.append(digits, caption);
      clock.append(unit);
      slots.push(digits);
    }

    function half(className, value) {
      const node = element("half " + className);
      node.dataset.value = value;
      return node;
    }

    function showDigit(digit, value, animate, force) {
      const last = digit.dataset.value;
      if (last === value && !force) return;
      digit.dataset.value = value;
      digit.replaceChildren(half("upper", value), half("lower", value));
      if (!animate || !last || reduce.matches) return;
      const lower = digit.lastChild;
      lower.dataset.value = last;
      const outgoing = half("outgoing", last);
      const incoming = half("incoming", value);
      digit.append(outgoing, incoming);
      incoming.addEventListener("animationend", () => {
        lower.dataset.value = value;
        outgoing.remove();
        incoming.remove();
      }, { once: true });
    }

    function showClock(seconds, animate, force) {
      const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
        Math.floor(seconds / 60) % 60, seconds % 60];
      values.forEach((value, i) => {
        const chars = String(value).padStart(i === 0 ? 1 : 2, "0");
        const digits = slots[i];
        if (digits.childElementCount !== chars.length) {
          digits.replaceChildren(...Array.from(chars, () => element("digit")));
        }
        Array.from(chars).forEach((char, index) => {
          showDigit(digits.children[index], char, animate, force);
        });
      });
      id("spoken").textContent = values.map((value, i) => value + " " + copy.units[i]).join(" ");
    }

    function render(animate = true, force = false) {
      clearTimeout(timer);
      const stamp = Date.now();
      const phase = stamp < start ? "before" : stamp < end ? "active" : "ended";
      if (state !== phase) {
        state = phase;
        id("state").textContent = copy[phase];
        clock.hidden = id("spoken").hidden = phase !== "before";
      }
      const seconds = Math.max(0, Math.ceil((start - stamp) / 1000));
      if (phase === "before" && (previousSecond !== seconds || force)) {
        showClock(seconds, animate, force);
      }
      previousSecond = seconds;
      const year = yearFormat.format(stamp);
      if (year !== previousYear) {
        id("year").hidden = year === id("year").textContent;
        previousYear = year;
      }
      if (validScale) {
        const fraction = Math.max(0, Math.min(1, (stamp - opening) / (start - opening)));
        id("track").style.setProperty("--progress", fraction * 100 + "%");
        id("marker").hidden = fraction === 0;
      }
      if (document.hidden || phase === "ended") return;
      let delay = 60000;
      if (phase === "before") delay = start - stamp - (seconds - 1) * 1000;
      if (phase === "active") delay = Math.min(delay, end - stamp);
      timer = setTimeout(render, Math.max(1, Math.ceil(delay)));
    }

    document.addEventListener("visibilitychange", () => {
      clearTimeout(timer);
      if (!document.hidden) render(false, true);
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted) render(false, true);
    });
    reduce.addEventListener("change", () => render(false, true));
    render(false);
  }

  function initRegistration() {
    const email = id("email");
    const consent = id("required");
    const marketing = id("marketing");
    const form = id("registration");
    const policy = form.querySelector("details");
    const note = id("note");
    email.placeholder = copy.placeholder;
    id("marketing-row").hidden = !config.showMarketingConsent;

    function syncForm() {
      const valid = email.validity.valid;
      if (!valid) {
        consent.checked = marketing.checked = false;
        policy.open = false;
      }
      id("agreements").hidden = id("submit").hidden = !valid;
      id("submit").disabled = !(valid && consent.checked);
    }

    email.addEventListener("input", () => {
      email.removeAttribute("aria-invalid");
      if (note.textContent !== copy.privacyNote) note.textContent = copy.privacyNote;
      syncForm();
    });
    email.addEventListener("blur", () => {
      if (!email.value || email.validity.valid) return;
      email.setAttribute("aria-invalid", "true");
      note.textContent = copy.invalidEmail;
    });
    consent.addEventListener("change", syncForm);
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!email.validity.valid || !consent.checked) return;
      form.reset();
      syncForm();
      email.focus();
      note.textContent = copy.success;
    });
    syncForm();
  }

  function initCalendar() {
    function utc(stamp) {
      return new Date(stamp).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    }

    function escapeText(value) {
      return String(value).replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n")
        .replace(/,/g, "\\,").replace(/;/g, "\\;");
    }

    function fold(line) {
      const encoder = new TextEncoder();
      const lines = [];
      let current = "";
      let bytes = 0;
      for (const char of line) {
        const count = encoder.encode(char).length;
        if (bytes + count > 75) {
          lines.push(current);
          current = " ";
          bytes = 1;
        }
        current += char;
        bytes += count;
      }
      lines.push(current);
      return lines.join("\r\n");
    }

    id("calendar").addEventListener("click", () => {
      const location = [config.city, config.place].filter(Boolean).join(", ");
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SitePrompt//Event Poster//RU",
        "BEGIN:VEVENT", "UID:" + escapeText(config.calendarUid), "DTSTAMP:" + utc(Date.now()),
        "DTSTART:" + utc(start), "DTEND:" + utc(end), "SUMMARY:" + escapeText(config.title),
        "LOCATION:" + escapeText(location),
        "DESCRIPTION:" + escapeText("Демонстрационная встреча. Точное место первой встречи уточняется."),
        "END:VEVENT", "END:VCALENDAR"];
      const data = lines.map(fold).join("\r\n") + "\r\n";
      const url = URL.createObjectURL(new Blob([data], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "meeting.ics";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
})();
