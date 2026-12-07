(() => {
  "use strict";

  const config = window.eventConfig;
  const formatter = options => new Intl.DateTimeFormat("ru-RU", {
    timeZone: config.timeZone, ...options
  });
  const start = new Date(config.startsAt);
  const lastDay = new Date(Date.parse(config.endsAt) - 1);
  const dates = formatter({ day: "numeric", month: "long" });
  const shortDate = formatter({ day: "numeric", month: "short" });
  const dayParts = formatter({ day: "numeric", month: "numeric", year: "numeric" });
  const clock = formatter({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const timeRange = clock.format(start) + "–" + clock.format(new Date(config.openingEndsAt));
  const zone = formatter({ timeZoneName: "shortOffset" }).formatToParts(start)
    .find(part => part.type === "timeZoneName").value.replace(/^GMT/u, "UTC");
  const page = document.body.dataset.page;
  const pages = [
    ["program", "Программа", "./program.html"],
    ["venue", "Место", "./venue.html"],
    ["faq", "Вопросы", "./faq.html"],
    ["register", "Записаться", "./register.html"]
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function makeLink(label, url, current) {
    const link = element("a", "", label);
    link.href = url;
    if (current) link.setAttribute("aria-current", "page");
    return link;
  }

  const header = document.querySelector("[data-site-header]");
  const skip = makeLink("К содержанию", "#content");
  skip.className = "skip";
  const brand = makeLink(config.brand, "./index.html", page === "home");
  brand.className = "site-brand";
  brand.setAttribute("aria-label", config.brand + " — афиша");
  const navigation = element("nav", "site-nav");
  navigation.setAttribute("aria-label", "Основная навигация");
  for (const [key, label, url] of pages) navigation.append(makeLink(label, url, page === key));
  header.append(skip, brand, navigation);

  const footer = document.querySelector("[data-site-footer]");
  footer.append(element("p", "", "Демозапись не бронирует место. Форма проверяет почту в браузере и не сохраняет адрес."),
    makeLink("Данные в демоформе", "./privacy.html", page === "privacy"));

  const values = {
    title: config.title,
    city: config.city,
    "date-range": dates.formatRange(start, lastDay),
    "start-time": clock.format(start),
    "time-range": timeRange,
    zone,
    capacity: String(config.conditions.capacity)
  };
  for (const node of document.querySelectorAll("[data-event]")) {
    node.textContent = values[node.dataset.event];
  }

  function localDay(stamp) {
    const { year, month, day } = Object.fromEntries(dayParts.formatToParts(stamp)
      .map(part => [part.type, part.value]));
    return Date.UTC(year, Number(month) - 1, day) / 86400000;
  }

  const conditions = [
    ["Участие", config.conditions.price],
    ["Мест", String(config.conditions.capacity)],
    ["Длительность", new Intl.NumberFormat("ru-RU", { style: "unit", unit: "day", unitDisplay: "long" })
      .format(localDay(lastDay) - localDay(start) + 1)],
    ["С собой", config.conditions.equipment]
  ];
  for (const list of document.querySelectorAll("[data-conditions]")) {
    for (const [label, value] of conditions) {
      const group = element("div");
      group.append(element("dt", "", label), element("dd", "", value));
      list.append(group);
    }
  }

  const overview = document.querySelector("[data-program-overview]");
  const agenda = document.querySelector("[data-agenda]");
  if (overview) renderOverview(overview);
  if (agenda) renderAgenda(agenda);

  function stageTime(stage) {
    const stamp = new Date(start.getTime() + stage.offset * 60000);
    const label = stage.offset < 1440 ? clock.format(stamp) : shortDate.format(stamp);
    const time = element("time", "stage-time", label);
    time.dateTime = stamp.toISOString();
    return time;
  }

  function renderOverview(list) {
    for (const stage of config.program.filter(item => item.offset < 1440)) {
      const row = element("li");
      row.append(stageTime(stage), element("span", "", stage.title));
      list.append(row);
    }
  }

  function renderAgenda(list) {
    for (const [index, stage] of config.program.entries()) {
      const row = element("li");
      const details = element("details", "agenda-item disclosure");
      details.setAttribute("name", "agenda");
      const summary = element("summary");
      const indicator = element("span", "plus");
      indicator.setAttribute("aria-hidden", "true");
      summary.append(stageTime(stage), element("span", "stage-title", stage.title), indicator);
      details.append(summary, element("p", "stage-detail", stage.detail));
      details.open = index === 0;
      row.append(details);
      list.append(row);
    }

  }

  const gallery = document.querySelector("[data-gallery]");
  if (gallery) initGallery(gallery);

  function initGallery(gallery) {
    const track = gallery.querySelector("[data-gallery-track]");
    const slides = track.children;
    const pause = gallery.querySelector("[data-gallery-pause]");
    const desktop = matchMedia("(min-width: 800px) and (hover: hover) and (pointer: fine)");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    let hovered = false;
    let paused = false;
    let timer;

    function step(offset) {
      const current = Math.round(track.scrollLeft / track.clientWidth);
      const next = (current + offset + slides.length) % slides.length;
      track.scrollTo({
        left: slides[next].offsetLeft,
        behavior: reduce.matches ? "instant" : "smooth"
      });
    }

    function syncAutoplay() {
      clearTimeout(timer);
      pause.hidden = !desktop.matches || reduce.matches;
      if (pause.hidden || paused || !inView || document.hidden || hovered ||
          gallery.contains(document.activeElement)) return;
      timer = setTimeout(() => {
        step(1);
        syncAutoplay();
      }, 5000);
    }

    gallery.querySelector("[data-gallery-prev]").addEventListener("click", () => step(-1));
    gallery.querySelector("[data-gallery-next]").addEventListener("click", () => step(1));
    track.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    });
    pause.addEventListener("click", () => {
      paused = !paused;
      pause.setAttribute("aria-label", paused ? "Возобновить автолистание" : "Приостановить автолистание");
      pause.firstElementChild.textContent = paused ? "▷" : "Ⅱ";
      syncAutoplay();
    });
    gallery.addEventListener("pointerenter", () => {
      hovered = true;
      syncAutoplay();
    });
    gallery.addEventListener("pointerleave", () => {
      hovered = false;
      syncAutoplay();
    });
    gallery.addEventListener("focusin", syncAutoplay);
    gallery.addEventListener("focusout", () => queueMicrotask(syncAutoplay));
    document.addEventListener("visibilitychange", syncAutoplay);
    desktop.addEventListener("change", syncAutoplay);
    reduce.addEventListener("change", syncAutoplay);
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      syncAutoplay();
    }, { threshold: .35 }).observe(track);
    syncAutoplay();
  }
})();
