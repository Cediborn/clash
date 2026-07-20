// ClashBoard v2 — timetable GENERATOR engine.
// Data model: courses each have multiple groups; each group has one
// or more weekly sessions (day+time+venue). The user picks which
// COURSES they're taking; this engine enumerates every valid
// combination of groups across those courses, discards any
// combination with a time clash, scores the rest against
// user-weighted preferences, and surfaces the top options.
// Everything persists to localStorage only — nothing leaves the browser.

const COURSES_KEY = "unisphere_tt_courses_v2";
const FULL_GROUPS_KEY = "unisphere_tt_full_groups_v2";
const WEIGHTS_KEY = "unisphere_tt_weights_v2";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];

let courses = loadCourses();          // [{id, code, title, groups:[{id,label,lecturer,sessions:[{day,start,end,venue}]}]}]
let fullGroups = loadFullGroups();    // Set of group ids permanently excluded
let weights = loadWeights();          // {earlyClasses, freeFriday, minimalGaps, compact, preferredTime}
let rankedResults = [];               // current sorted list of valid combinations
let currentIndex = 0;                 // which ranked result is currently shown

// ---------- storage ----------

function loadCourses() {
  try {
    const raw = localStorage.getItem(COURSES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}
function saveCourses() {
  try { localStorage.setItem(COURSES_KEY, JSON.stringify(courses)); } catch (e) {}
}
function loadFullGroups() {
  try {
    const raw = localStorage.getItem(FULL_GROUPS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (e) { return new Set(); }
}
function saveFullGroups() {
  try { localStorage.setItem(FULL_GROUPS_KEY, JSON.stringify([...fullGroups])); } catch (e) {}
}
function loadWeights() {
  try {
    const raw = localStorage.getItem(WEIGHTS_KEY);
    return raw ? JSON.parse(raw) : defaultWeights();
  } catch (e) { return defaultWeights(); }
}
function saveWeights() {
  try { localStorage.setItem(WEIGHTS_KEY, JSON.stringify(weights)); } catch (e) {}
}
function defaultWeights() {
  return { earlyClasses: 5, freeFriday: 5, minimalGaps: 5, compact: 5, preferredTime: 0, preferredWindow: "none" };
}

// ---------- helpers ----------

function uid(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
function formatTime(hhmm) {
  const mins = toMinutes(hhmm);
  const h24 = Math.floor(mins / 60), m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  let h12 = h24 % 12; if (h12 === 0) h12 = 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}
function overlaps(aStart, aEnd, bStart, bEnd) {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

// ---------- course/group/session data management ----------

function addCourse(code, title) {
  courses.push({ id: uid("course"), code: code.toUpperCase(), title: title || "", groups: [] });
  saveCourses();
}
function removeCourse(courseId) {
  const course = courses.find((c) => c.id === courseId);
  if (course) course.groups.forEach((g) => fullGroups.delete(g.id));
  courses = courses.filter((c) => c.id !== courseId);
  saveCourses(); saveFullGroups();
}
function addGroup(courseId, label, lecturer) {
  const course = courses.find((c) => c.id === courseId);
  if (!course) return;
  course.groups.push({ id: uid("group"), label: label || `Group ${course.groups.length + 1}`, lecturer: lecturer || "", sessions: [] });
  saveCourses();
}
function removeGroup(courseId, groupId) {
  const course = courses.find((c) => c.id === courseId);
  if (!course) return;
  course.groups = course.groups.filter((g) => g.id !== groupId);
  fullGroups.delete(groupId);
  saveCourses(); saveFullGroups();
}
function addSession(courseId, groupId, day, start, end, venue) {
  const course = courses.find((c) => c.id === courseId);
  const group = course && course.groups.find((g) => g.id === groupId);
  if (!group) return;
  group.sessions.push({ day, start, end, venue: venue || "" });
  saveCourses();
}
function removeSession(courseId, groupId, sessionIndex) {
  const course = courses.find((c) => c.id === courseId);
  const group = course && course.groups.find((g) => g.id === groupId);
  if (!group) return;
  group.sessions.splice(sessionIndex, 1);
  saveCourses();
}

// ---------- combination generation ----------

// Returns every valid (clash-free) combination as an array of
// { courseId, code, group } — one chosen group per course.
function generateValidCombinations(selectedCourseIds) {
  const relevant = courses.filter((c) => selectedCourseIds.includes(c.id));
  // filter out permanently-full groups from consideration
  const pools = relevant.map((c) => ({
    courseId: c.id,
    code: c.code,
    options: c.groups.filter((g) => !fullGroups.has(g.id) && g.sessions.length > 0),
  }));

  if (pools.some((p) => p.options.length === 0)) return []; // a required course has no available group

  const results = [];
  function backtrack(i, chosen) {
    if (i === pools.length) {
      results.push(chosen.slice());
      return;
    }
    const pool = pools[i];
    for (const group of pool.options) {
      // check this group's sessions against everything already chosen
      let clash = false;
      for (const picked of chosen) {
        if (sessionsClash(group.sessions, picked.group.sessions)) { clash = true; break; }
      }
      if (clash) continue;
      chosen.push({ courseId: pool.courseId, code: pool.code, group });
      backtrack(i + 1, chosen);
      chosen.pop();
    }
  }
  backtrack(0, []);
  return results;
}

function sessionsClash(sessionsA, sessionsB) {
  for (const a of sessionsA) {
    for (const b of sessionsB) {
      if (a.day === b.day && overlaps(a.start, a.end, b.start, b.end)) return true;
    }
  }
  return false;
}

function flattenSessions(combo) {
  const flat = [];
  combo.forEach((pick) => {
    pick.group.sessions.forEach((s) => {
      flat.push({ ...s, code: pick.code, groupLabel: pick.group.label, groupId: pick.group.id, courseId: pick.courseId });
    });
  });
  return flat;
}

// ---------- ranking ----------

function scoreCombo(combo, w) {
  const sessions = flattenSessions(combo);
  if (sessions.length === 0) return 0;

  // 1. fewer early classes (before 9:00 AM)
  const earlyCount = sessions.filter((s) => toMinutes(s.start) < 540).length;
  const scoreEarly = 1 - earlyCount / sessions.length;

  // 2. free Fridays
  const friCount = sessions.filter((s) => s.day === "FRI").length;
  const scoreFriday = 1 - Math.min(1, friCount / 4);

  // 3. minimal gaps between classes on the same day
  let totalGap = 0;
  DAYS.forEach((day) => {
    const daySessions = sessions.filter((s) => s.day === day).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    for (let i = 1; i < daySessions.length; i++) {
      const gap = toMinutes(daySessions[i].start) - toMinutes(daySessions[i - 1].end);
      if (gap > 0) totalGap += gap;
    }
  });
  const scoreGaps = 1 - Math.min(1, totalGap / 480);

  // 4. compact schedule (fewer distinct days used)
  const daysUsed = new Set(sessions.map((s) => s.day)).size;
  const scoreCompact = 1 - (daysUsed - 1) / 4;

  // 5. preferred time window
  let scorePref = 1;
  if (w.preferredWindow === "morning") {
    scorePref = sessions.filter((s) => toMinutes(s.start) < 720).length / sessions.length;
  } else if (w.preferredWindow === "afternoon") {
    scorePref = sessions.filter((s) => toMinutes(s.start) >= 720).length / sessions.length;
  }

  const weightSum = w.earlyClasses + w.freeFriday + w.minimalGaps + w.compact + w.preferredTime;
  if (weightSum === 0) return 0.5;

  return (
    (w.earlyClasses * scoreEarly +
      w.freeFriday * scoreFriday +
      w.minimalGaps * scoreGaps +
      w.compact * scoreCompact +
      w.preferredTime * scorePref) /
    weightSum
  );
}

function rankCombinations(combos, w) {
  return combos
    .map((combo) => ({ combo, score: scoreCombo(combo, w) }))
    .sort((a, b) => b.score - a.score);
}

// ---------- mark group as full -> swap logic ----------

function markGroupFull(courseId, groupId) {
  fullGroups.add(groupId);
  saveFullGroups();

  const current = rankedResults[currentIndex];
  if (!current) { runGeneration(); return; }

  const otherPicks = current.combo.filter((p) => p.courseId !== courseId);
  const course = courses.find((c) => c.id === courseId);
  const candidates = course.groups.filter((g) => g.id !== groupId && !fullGroups.has(g.id) && g.sessions.length > 0);

  let best = null, bestScore = -1;
  for (const candidate of candidates) {
    const clashes = otherPicks.some((p) => sessionsClash(p.group.sessions, candidate.sessions));
    if (clashes) continue;
    const testCombo = [...otherPicks, { courseId, code: course.code, group: candidate }];
    const s = scoreCombo(testCombo, weights);
    if (s > bestScore) { bestScore = s; best = candidate; }
  }

  if (best) {
    const newCombo = [...otherPicks, { courseId, code: course.code, group: best }];
    rankedResults[currentIndex] = { combo: newCombo, score: bestScore };
    renderResults();
    showNotice(`Swapped ${course.code} to ${best.label} — everything else stayed the same.`, "ok");
  } else {
    showNotice(`No ${course.code} alternative keeps the rest unchanged. Showing the next best full option instead.`, "warn");
    runGeneration(true);
  }
}

// ---------- generation entry point ----------

function runGeneration(keepIndex) {
  const selectedIds = courses.map((c) => c.id); // all added courses are included
  const combos = generateValidCombinations(selectedIds);
  rankedResults = rankCombinations(combos, weights);
  if (!keepIndex) currentIndex = 0;
  else currentIndex = Math.min(currentIndex, Math.max(0, rankedResults.length - 1));
  renderResults();
}

// ---------- rendering: course builder ----------

function renderCourseBuilder() {
  const container = document.getElementById("courseBuilder");
  if (!container) return;

  if (courses.length === 0) {
    container.innerHTML = `<div class="empty-note">No courses yet. Add one below, or load the sample set to see how it works.</div>`;
    return;
  }

  container.innerHTML = courses
    .map((course) => {
      const groupsHtml = course.groups
        .map((group) => {
          const isFull = fullGroups.has(group.id);
          const sessionsHtml = group.sessions
            .map(
              (s, si) => `
              <div class="session-row">
                <span class="session-text">${s.day} · ${formatTime(s.start)}–${formatTime(s.end)}${s.venue ? " · " + escapeHtml(s.venue) : ""}</span>
                <button class="remove" data-action="removeSession" data-course="${course.id}" data-group="${group.id}" data-session="${si}" aria-label="Remove session"><svg class="icon" viewBox="0 0 24 24"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg></button>
              </div>`
            )
            .join("");

          return `
            <div class="group-card ${isFull ? "is-full" : ""}">
              <div class="group-head">
                <span class="group-label">${escapeHtml(group.label)}${group.lecturer ? " · " + escapeHtml(group.lecturer) : ""}</span>
                <span style="display:flex; gap:6px;">
                  ${isFull ? `<span class="full-tag">Full</span>` : `<button class="btn-mini" data-action="markFullBuilder" data-course="${course.id}" data-group="${group.id}">Mark full</button>`}
                  <button class="remove" data-action="removeGroup" data-course="${course.id}" data-group="${group.id}" aria-label="Remove group"><svg class="icon" viewBox="0 0 24 24"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg></button>
                </span>
              </div>
              <div class="session-list">${sessionsHtml || `<div class="session-text" style="opacity:0.5;">No sessions added</div>`}</div>
              <form class="add-session-form" data-course="${course.id}" data-group="${group.id}">
                <select name="day" required>
                  <option value="" disabled selected>Day</option>
                  <option value="MON">Mon</option><option value="TUE">Tue</option><option value="WED">Wed</option>
                  <option value="THU">Thu</option><option value="FRI">Fri</option>
                </select>
                <input type="time" name="start" required>
                <input type="time" name="end" required>
                <input type="text" name="venue" placeholder="Venue">
                <button type="submit" class="btn-mini-add" aria-label="Add session"><svg class="icon" viewBox="0 0 24 24"><path d="M12 4.5v15M4.5 12h15"/></svg></button>
              </form>
            </div>`;
        })
        .join("");

      return `
        <div class="course-card">
          <div class="course-head">
            <span class="course-code">${escapeHtml(course.code)}</span>
            <button class="remove" data-action="removeCourse" data-course="${course.id}" aria-label="Remove course"><svg class="icon" viewBox="0 0 24 24"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg></button>
          </div>
          <div class="group-list">${groupsHtml}</div>
          <form class="add-group-form" data-course="${course.id}">
            <input type="text" name="label" placeholder="Group label, e.g. Group 2">
            <input type="text" name="lecturer" placeholder="Lecturer (optional)">
            <button type="submit" class="btn btn-secondary" style="padding:8px 14px;">Add group</button>
          </form>
        </div>`;
    })
    .join("");

  // wire up dynamically-created controls
  container.querySelectorAll('[data-action="removeCourse"]').forEach((btn) =>
    btn.addEventListener("click", () => { removeCourse(btn.dataset.course); renderCourseBuilder(); })
  );
  container.querySelectorAll('[data-action="removeGroup"]').forEach((btn) =>
    btn.addEventListener("click", () => { removeGroup(btn.dataset.course, btn.dataset.group); renderCourseBuilder(); })
  );
  container.querySelectorAll('[data-action="removeSession"]').forEach((btn) =>
    btn.addEventListener("click", () => { removeSession(btn.dataset.course, btn.dataset.group, Number(btn.dataset.session)); renderCourseBuilder(); })
  );
  container.querySelectorAll('[data-action="markFullBuilder"]').forEach((btn) =>
    btn.addEventListener("click", () => { fullGroups.add(btn.dataset.group); saveFullGroups(); renderCourseBuilder(); })
  );
  container.querySelectorAll(".add-group-form").forEach((form) =>
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(form);
      addGroup(form.dataset.course, data.get("label"), data.get("lecturer"));
      renderCourseBuilder();
    })
  );
  container.querySelectorAll(".add-session-form").forEach((form) =>
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const start = data.get("start"), end = data.get("end");
      if (toMinutes(end) <= toMinutes(start)) { alert("End time must be after start time."); return; }
      addSession(form.dataset.course, form.dataset.group, data.get("day"), start, end, data.get("venue"));
      renderCourseBuilder();
    })
  );
}

// ---------- rendering: results (calendar + paging) ----------

function renderResults() {
  const wrap = document.getElementById("resultsWrap");
  const pager = document.getElementById("resultsPager");
  if (!wrap) return;

  if (rankedResults.length === 0) {
    wrap.innerHTML = `<div class="empty-note">No clash-free combination found yet. Add courses with groups and sessions, then hit "Generate timetables."</div>`;
    pager.innerHTML = "";
    return;
  }

  const current = rankedResults[currentIndex];
  const sessions = flattenSessions(current.combo);

  pager.innerHTML = `
    <button type="button" id="prevOption" ${currentIndex === 0 ? "disabled" : ""} aria-label="Previous option"><svg class="icon" viewBox="0 0 24 24"><path d="M15 5.5L8 12l7 6.5"/></svg></button>
    <span class="pager-label">Option ${currentIndex + 1} of ${rankedResults.length} · Score ${(current.score * 100).toFixed(0)}%</span>
    <button type="button" id="nextOption" ${currentIndex === rankedResults.length - 1 ? "disabled" : ""} aria-label="Next option"><svg class="icon" viewBox="0 0 24 24"><path d="M9 5.5L16 12l-7 6.5"/></svg></button>
  `;
  document.getElementById("prevOption").addEventListener("click", () => { currentIndex--; renderResults(); });
  document.getElementById("nextOption").addEventListener("click", () => { currentIndex++; renderResults(); });

  const grid = DAYS.map((day) => {
    const daySessions = sessions.filter((s) => s.day === day).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    const cards = daySessions.length
      ? daySessions
          .map(
            (s) => `
            <div class="slot-card">
              <div class="time">${formatTime(s.start)}–${formatTime(s.end)}</div>
              <div class="code">${escapeHtml(s.code)} · ${escapeHtml(s.groupLabel)}</div>
              ${s.venue ? `<div class="venue">${escapeHtml(s.venue)}</div>` : ""}
              <button class="mark-full-btn" data-course="${s.courseId}" data-group="${s.groupId}">Mark this group full</button>
            </div>`
          )
          .join("")
      : `<div style="color:var(--text-tertiary); font-family: var(--font-mono); font-size:0.72rem; text-align:center; padding: 16px 0;">— free —</div>`;
    return `<div><div class="day-col-head">${day}</div><div class="day-col">${cards}</div></div>`;
  }).join("");

  wrap.innerHTML = `<div class="week-board"><div class="week-grid">${grid}</div></div>`;

  wrap.querySelectorAll(".mark-full-btn").forEach((btn) =>
    btn.addEventListener("click", () => markGroupFull(btn.dataset.course, btn.dataset.group))
  );
}

function showNotice(text, kind) {
  const el = document.getElementById("notice");
  if (!el) return;
  el.textContent = text;
  el.className = `notice show ${kind}`;
  clearTimeout(showNotice._t);
  showNotice._t = setTimeout(() => { el.classList.remove("show"); }, 6000);
}

// ---------- weights UI ----------

function initWeights() {
  const ids = ["earlyClasses", "freeFriday", "minimalGaps", "compact", "preferredTime"];
  ids.forEach((id) => {
    const el = document.getElementById(`w_${id}`);
    if (!el) return;
    el.value = weights[id];
    el.addEventListener("input", () => {
      weights[id] = Number(el.value);
      document.getElementById(`w_${id}_val`).textContent = el.value;
      saveWeights();
    });
    document.getElementById(`w_${id}_val`).textContent = el.value;
  });

  const windowSel = document.getElementById("w_preferredWindow");
  if (windowSel) {
    windowSel.value = weights.preferredWindow;
    windowSel.addEventListener("change", () => { weights.preferredWindow = windowSel.value; saveWeights(); });
  }
}

// ---------- top-level form handling ----------

function initAddCourseForm() {
  const form = document.getElementById("addCourseForm");
  const datalist = document.getElementById("courseCatalog");
  if (datalist && typeof UG_COURSES !== "undefined") {
    datalist.innerHTML = UG_COURSES.map((c) => `<option value="${c.code}">${c.title}</option>`).join("");
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const code = (data.get("code") || "").trim();
    if (!code) return;
    addCourse(code, "");
    renderCourseBuilder();
    form.reset();
  });

  document.getElementById("loadSampleBtn").addEventListener("click", () => {
    courses = SAMPLE_COURSES.map((c) => ({ ...c, groups: c.groups.map((g) => ({ ...g, sessions: g.sessions.map((s) => ({ ...s })) })) }));
    fullGroups = new Set();
    saveCourses(); saveFullGroups();
    renderCourseBuilder();
  });

  document.getElementById("clearAllBtn").addEventListener("click", () => {
    if (courses.length === 0) return;
    if (confirm("Remove every course and generated result?")) {
      courses = []; fullGroups = new Set(); rankedResults = []; currentIndex = 0;
      saveCourses(); saveFullGroups();
      renderCourseBuilder(); renderResults();
    }
  });

  document.getElementById("generateBtn").addEventListener("click", () => {
    if (courses.length === 0) { alert("Add at least one course with a group and session first."); return; }
    runGeneration();
    document.getElementById("results-anchor")?.scrollIntoView({ behavior: "smooth" });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initAddCourseForm();
  initWeights();
  renderCourseBuilder();
  renderResults();
});
