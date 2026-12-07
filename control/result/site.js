(() => {
  'use strict';



  const event = window.EVENT;
  const start = new Date(event.start);
  const opens = new Date(event.registrationOpens);
  const end = new Date(event.endExclusive);
  const lastDay = new Date(end.getTime() - 1);
  const firstHour = event.program.firstHour.map((entry) => ({ at: event.start, ...entry }));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const plural = new Intl.PluralRules('ru');
  const minutes = 60 * 1000;
  const hours = 60 * minutes;
  const days = 24 * hours;

  function dateFormat(options) {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: event.timeZone, ...options });
  }

  function typography(value) {
    return value.replace(
      /(?<![\p{L}\p{N}])(?:а|без|в|во|да|до|за|и|из|к|ко|на|не|ни|но|о|об|от|по|под|при|с|со|у|для) +(?=\S)/giu,
      (match) => match.trimEnd() + '\u00a0'
    );
  }

  function dateParts(date) {
    const formatter = dateFormat({ day: 'numeric', month: 'numeric', year: 'numeric' });
    return Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  }

  function clock(date) {
    return dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
  }

  function dateRange(first, last) {
    const startParts = dateParts(first);
    const endParts = dateParts(last);
    const long = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' });
    const month = dateFormat({ day: 'numeric', month: 'long' });
    const fullEnd = long.format(last).replace(/\sг\.$/u, '');
    if (startParts.year !== endParts.year) return long.format(first).replace(/\sг\.$/u, '') + ' — ' + fullEnd;
    if (startParts.month !== endParts.month) return month.format(first) + ' — ' + fullEnd;
    if (startParts.day !== endParts.day) return startParts.day + '–' + fullEnd;
    return fullEnd;
  }

  function dayNumber(date) {
    const { year, month, day } = dateParts(date);
    return Date.UTC(year, month - 1, day) / days;
  }

  function quantity(number, words) {
    return number + '\u00a0' + (words[plural.select(number)] ?? words.other);
  }

  const calendarDays = dayNumber(lastDay) - dayNumber(start) + 1;
  const capacity = quantity(event.capacity, { one: 'место', few: 'места', other: 'мест' });
  const duration = quantity(calendarDays, { one: 'календарный день', few: 'календарных дня', other: 'календарных дней' });
  const offset = dateFormat({ timeZoneName: 'shortOffset' }).formatToParts(start)
    .find(({ type }) => type === 'timeZoneName').value.replace(/^(GMT|UTC)/u, 'UTC');
  const shortDate = dateFormat({ day: '2-digit', month: '2-digit' });
  const longDate = dateFormat({ day: 'numeric', month: 'long' });
  const labels = {
    series: event.series,
    name: event.name,
    city: event.city,
    venue: event.venue,
    address: event.address,
    price: event.conditions.price,
    capacityPhrase: 'Для участия доступно ' + capacity,
    conditions: [event.conditions.price, capacity, duration, event.conditions.equipment].join(', ') + '.',
    dateRange: dateRange(start, lastDay),
    dateNumber: shortDate.format(start),
    startTime: clock(start),
    zone: event.city + ' (' + offset + ')',
    startDateShort: longDate.format(start),
    openingDate: longDate.format(opens),
    startDateLong: longDate.format(start)
  };

  for (const element of document.querySelectorAll('[data-event]')) {
    element.textContent = typography(labels[element.dataset.event]);
  }
  for (const time of document.querySelectorAll('time[data-date]')) {
    time.dateTime = time.classList.contains('date-number')
      ? event[time.dataset.date].slice(0, 10)
      : event[time.dataset.date];
  }
  document.title = document.body.dataset.page === 'index'
    ? event.name
    : document.title.split(' — ')[0] + ' — ' + event.name;

  function append(parent, name, className, value) {
    const child = document.createElement(name);
    if (className) child.className = className;
    if (value) child.textContent = typography(value);
    parent.append(child);
    return child;
  }

  function renderSchedule() {
    const preview = document.querySelector('[data-schedule-preview]');
    if (preview) {
      for (const entry of firstHour) {
        const row = append(preview, 'li');
        append(row, 'time', 'schedule-time', clock(new Date(entry.at))).dateTime = entry.at;
        append(row, 'span', '', entry.title);
      }
    }
    const schedule = document.querySelector('[data-schedule]');
    if (!schedule) return;
    const entries = [...firstHour, ...event.program.followUp];
    entries.forEach((entry, index) => {
      const detail = append(schedule, 'details');
      detail.name = 'schedule';
      detail.open = index === 0;
      const summary = append(detail, 'summary');
      const date = new Date(entry.at);
      const timed = index < firstHour.length;
      append(summary, 'time', 'schedule-time', timed ? clock(date) : longDate.format(date)).dateTime =
        timed ? entry.at : entry.at.slice(0, 10);
      append(summary, 'span', 'schedule-title', entry.title);
      append(summary, 'span', 'disclosure-icon').setAttribute('aria-hidden', 'true');
      const answer = append(detail, 'div', 'answer');
      append(answer, 'p', '', entry.description);
      if (index === firstHour.length - 1) {
        const until = append(answer, 'p', 'hour-end', 'Общий час завершится');
        until.append(' в\u00a0');
        append(until, 'time', '', clock(new Date(event.endOfFirstHour))).dateTime = event.endOfFirstHour;
        until.append('.');
      }
    });
  }

  function renderDigits(flaps, value) {
    const digits = String(value).padStart(2, '0');
    if (flaps.childElementCount !== digits.length) flaps.replaceChildren();
    let position = 0;
    for (const digit of digits) {
      const flap = flaps.children[position++] ?? append(flaps, 'span', 'flap');
      const previous = flap.firstElementChild;
      if (previous?.textContent === digit) continue;
      flap.replaceChildren();
      const next = append(flap, 'span', 'flap-digit', digit);
      if (previous && !reduceMotion.matches) {
        next.animate(
          [{ transform: 'translateY(-30%)', opacity: 0.45 }, { transform: 'translateY(0)', opacity: 1 }],
          { duration: 220, easing: 'ease-out' }
        );
      }
    }
  }

  function startCountdown() {
    const timer = document.querySelector('[data-countdown]');
    if (!timer) return;
    const caption = timer.querySelector('[data-countdown-caption]');
    const visual = timer.querySelector('.countdown-units');
    const units = [...timer.querySelectorAll('[data-unit]')];
    const progress = document.querySelector('[data-timeline]');
    const mobile = matchMedia('(max-width: 650px)');

    function tick() {
      const now = Date.now();
      const before = now < start;
      progress.value = Math.min(1, Math.max(0, (now - opens) / Math.max(1, start - opens)));
      const label = now >= end ? 'Завершено' : before ? 'До\u00a0начала' : 'Встреча началась';
      if (caption.textContent !== label) caption.textContent = label;
      visual.hidden = !before;
      if (!before) {
        timer.setAttribute('aria-label', label);
        return;
      }
      const left = Math.ceil((start - now) / 1000);
      const values = [
        Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60
      ];
      const names = [
        { one: 'день', few: 'дня', other: 'дней' },
        { one: 'час', few: 'часа', other: 'часов' },
        { one: 'минута', few: 'минуты', other: 'минут' },
        { one: 'секунда', few: 'секунды', other: 'секунд' }
      ];
      units.forEach((unit, index) => renderDigits(unit, values[index]));
      const visibleValues = values.slice(0, mobile.matches ? 3 : 4);
      const accessible = label + ' ' + visibleValues.map((value, index) => quantity(value, names[index])).join(' ');
      if (timer.getAttribute('aria-label') !== accessible) timer.setAttribute('aria-label', accessible);
    }

    tick();
    setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
  }

  function setupGallery() {
    const gallery = document.querySelector('[data-gallery]');
    if (!gallery) return;
    const track = gallery.querySelector('.gallery-track');
    const pause = gallery.querySelector('[data-gallery-pause]');
    const pointer = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 651px)');
    let timer;
    let visible = false;
    let hovered = false;
    let paused = false;

    function advance(step) {
      const current = Math.round(track.scrollLeft / track.clientWidth);
      const count = track.children.length;
      const next = (current + step + count) % count;
      track.scrollTo({ left: next * track.clientWidth, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    }

    function syncAutoplay() {
      clearInterval(timer);
      const available = pointer.matches && !reduceMotion.matches;
      pause.hidden = !available;
      if (!available || paused || !visible || hovered || gallery.contains(document.activeElement)) return;
      if (document.hidden || !document.hasFocus()) return;
      timer = setInterval(() => advance(1), 5000);
    }

    gallery.querySelector('[data-gallery-prev]').addEventListener('click', () => advance(-1));
    gallery.querySelector('[data-gallery-next]').addEventListener('click', () => advance(1));
    track.addEventListener('keydown', (key) => {
      if (key.key !== 'ArrowLeft' && key.key !== 'ArrowRight') return;
      key.preventDefault();
      advance(key.key === 'ArrowLeft' ? -1 : 1);
    });
    pause.addEventListener('click', () => {
      paused = !paused;
      pause.setAttribute('aria-pressed', String(!paused));
      syncAutoplay();
    });

    gallery.addEventListener('pointerenter', (pointerEvent) => {
      hovered = pointerEvent.pointerType === 'mouse';
      syncAutoplay();
    });
    gallery.addEventListener('pointerleave', () => {
      hovered = false;
      syncAutoplay();
    });
    gallery.addEventListener('focusin', syncAutoplay);
    gallery.addEventListener('focusout', () => queueMicrotask(syncAutoplay));
    for (const query of [pointer, reduceMotion]) query.addEventListener('change', syncAutoplay);
    window.addEventListener('focus', syncAutoplay);
    window.addEventListener('blur', syncAutoplay);
    document.addEventListener('visibilitychange', syncAutoplay);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.4;
      syncAutoplay();
    }, { threshold: [0, 0.4] }).observe(track);
    syncAutoplay();
  }

  function setupRegistration() {
    const form = document.querySelector('[data-register]');
    if (!form) return;
    const email = form.querySelector('#email');
    const consent = form.querySelector('[data-required-consent]');
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('#form-status');
    let showError = false;

    function showStatus(text = '', kind = '') {
      const message = typography(text);
      if (status.textContent !== message) status.textContent = message;
      status.dataset.kind = kind;
      if (kind === 'error') email.setAttribute('aria-invalid', 'true');
      else email.removeAttribute('aria-invalid');
    }

    function syncForm() {
      const valid = email.validity.valid;
      button.hidden = !valid;
      button.disabled = !valid || !consent.checked;
      if (valid || !email.value.trim()) showError = false;
      if (showError) showStatus('Введите адрес в формате name@example.ru.', 'error');
      else if (status.dataset.kind === 'error') showStatus();
    }

    email.addEventListener('input', () => {
      if (status.dataset.kind === 'success') showStatus();
      syncForm();
    });
    email.addEventListener('blur', () => {
      showError = Boolean(email.value.trim()) && !email.validity.valid;
      syncForm();
    });
    form.addEventListener('change', syncForm);
    form.addEventListener('submit', (submit) => {
      submit.preventDefault();
      syncForm();
      if (button.disabled) return;
      form.reset();
      syncForm();
      showStatus('Демонстрация. Заявка не отправлена, данные не сохранены', 'success');
      email.focus();
    });
    syncForm();
  }

  function calendarText(value) {
    return value.replace(/\\/gu, '\\\\').replace(/\r\n|\r|\n/gu, '\\n').replace(/[;,]/gu, '\\$&');
  }

  function fold(line) {
    const encoder = new TextEncoder();
    const chunks = [''];
    let bytes = 0;
    for (const character of line) {
      const size = encoder.encode(character).length;
      if (bytes + size > 75) {
        chunks.push(' ');
        bytes = 1;
      }
      chunks[chunks.length - 1] += character;
      bytes += size;
    }
    return chunks.join('\r\n');
  }

  function setupCalendar() {
    const link = document.querySelector('[data-calendar]');
    if (!link) return;
    const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/gu, '');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Siteprompt//Workshop//RU',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:workshop-' + start.getTime() + '@siteprompt.local',
      'DTSTAMP:' + stamp(new Date()),
      'DTSTART:' + stamp(start),
      'DTEND:' + stamp(end),
      'SUMMARY:' + calendarText(event.name),
      'LOCATION:' + calendarText(event.venue + ', ' + event.address),
      'DESCRIPTION:' + calendarText(labels.conditions + '\nПервый час до ' + clock(new Date(event.endOfFirstHour)) + '.'),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    link.href = URL.createObjectURL(new Blob([lines.map(fold).join('\r\n') + '\r\n'], {
      type: 'text/calendar;charset=utf-8'
    }));
    link.hidden = false;
    window.addEventListener('pagehide', ({ persisted }) => {
      if (!persisted) URL.revokeObjectURL(link.href);
    });
  }

  renderSchedule();
  startCountdown();
  setupGallery();
  setupRegistration();
  setupCalendar();
})();
