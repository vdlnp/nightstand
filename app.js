"use strict";

const STORAGE_KEY = "nightstand_logs_v1";
const THEME_KEY = "nightstand_theme";
const STATUSES = ["finished", "in-progress", "want"];
const STATUS_LABELS = { finished: "Finished", "in-progress": "In Progress", want: "Want to Try" };
const $ = (id) => document.getElementById(id);

/* ---------- helpers ---------- */

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Only allow http(s) image URLs (and upgrade http -> https so nothing is blocked as mixed content)
function safeUrl(u) {
  const s = String(u ?? "").trim();
  return /^https?:\/\//i.test(s) ? s.replace(/^http:\/\//i, "https://") : "";
}

// Inline placeholder so we never depend on a third-party image host
function placeholder(media) {
  const glyph = media === "screen"
    ? "M26 38h28v22H26zM26 38l8-10M38 38l8-10M50 38l8-10"
    : "M28 26h14c3 0 4 2 4 5v28c-2-2-4-3-8-3H28zM64 26H50c-3 0-4 2-4 5v28c2-2 4-3 8-3h10z";
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 92 138'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%23fbbf24' stop-opacity='.55'/><stop offset='1' stop-color='%2338bdf8' stop-opacity='.55'/></linearGradient></defs>` +
    `<rect width='92' height='138' fill='url(%23g)'/>` +
    `<g transform='translate(0 22)' fill='none' stroke='white' stroke-opacity='.85' stroke-width='3' stroke-linejoin='round' stroke-linecap='round'><path d='${glyph}'/></g></svg>`;
  return `data:image/svg+xml,${svg}`;
}

function normalize(x) {
  if (!x || typeof x !== "object") return null;
  const title = String(x.title ?? "").trim();
  if (!title) return null;
  const rating = Math.min(5, Math.max(0, parseFloat(x.rating) || 0));
  return {
    id: String(x.id || uid()),
    media: x.media === "screen" ? "screen" : "book",
    title,
    creator: String(x.creator ?? "").trim(),
    cover: safeUrl(x.cover),
    status: STATUSES.includes(x.status) ? x.status : "finished",
    rating,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date ?? "")) ? x.date : "",
    review: String(x.review ?? "").trim()
  };
}

function formatDate(d) {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return isNaN(dt) ? d : dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

/* ---------- state ---------- */

function loadLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalize).filter(Boolean) : [];
  } catch {
    return [];
  }
}

let logs = loadLogs();
let activeMedia = "all";
let activeStatus = "all";
let searchTerm = "";

function saveLogs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  } catch {
    showToast("Couldn't save — browser storage is full or blocked.");
  }
}

function persistAndRender() {
  saveLogs();
  renderStats();
  renderLogs();
}

/* ---------- theme ---------- */

const root = document.documentElement;

function currentTheme() {
  return root.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  const meta = $("themeMeta");
  if (meta) meta.setAttribute("content", theme === "light" ? "#e9eef8" : "#06080f");
  const btn = $("themeBtn");
  btn.setAttribute("aria-label", theme === "light" ? "Switch to dark mode" : "Switch to light mode");
}

$("themeBtn").addEventListener("click", () => {
  const next = currentTheme() === "light" ? "dark" : "light";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
});

// Follow the phone/computer setting until the user picks a theme themselves
window.matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", (e) => {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
  if (!saved) applyTheme(e.matches ? "light" : "dark");
});

applyTheme(currentTheme());

/* ---------- rendering ---------- */

function renderStats() {
  $("statTotal").textContent = logs.length;
  $("statBooks").textContent = logs.filter((x) => x.media === "book").length;
  $("statScreen").textContent = logs.filter((x) => x.media === "screen").length;
  $("statFinished").textContent = logs.filter((x) => x.status === "finished").length;
}

function cardHTML(item) {
  const stars = item.rating > 0 ? `★ ${item.rating} / 5` : "Unrated";
  const cover = item.cover || placeholder(item.media);
  return `
    <article class="entry-card glass-card">
      <div class="entry-top">
        <img class="entry-cover" src="${esc(cover)}" alt="" width="68" height="102"
             loading="lazy" decoding="async" data-media="${item.media}" />
        <div class="entry-main">
          <div class="entry-badges">
            <span class="tag ${item.media === "book" ? "tag-book" : "tag-screen"}">${item.media === "book" ? "Book" : "Movie / Show"}</span>
            <span class="tag tag-status">${STATUS_LABELS[item.status]}</span>
          </div>
          <h3 class="entry-title">${esc(item.title)}</h3>
          <div class="entry-creator">${esc(item.creator)}</div>
          <div class="entry-rating">${stars}</div>
        </div>
      </div>
      <p class="entry-review">${item.review ? esc(item.review) : "No notes written."}</p>
      <div class="entry-foot">
        <span>${esc(formatDate(item.date))}</span>
        <div class="entry-actions">
          <button class="link-btn" type="button" data-action="edit" data-id="${esc(item.id)}">Edit</button>
          <button class="link-btn danger" type="button" data-action="delete" data-id="${esc(item.id)}">Delete</button>
        </div>
      </div>
    </article>`;
}

function renderLogs() {
  const q = searchTerm.toLowerCase();
  const filtered = logs.filter((item) => {
    const mediaOk = activeMedia === "all" || item.media === activeMedia;
    const statusOk = activeStatus === "all" || item.status === activeStatus;
    const searchOk = !q || item.title.toLowerCase().includes(q) || item.creator.toLowerCase().includes(q);
    return mediaOk && statusOk && searchOk;
  });

  if (!filtered.length) {
    const filtering = logs.length > 0;
    $("logGrid").innerHTML = `
      <div class="empty">
        <p>${filtering ? "Nothing matches those filters." : "Your nightstand is empty."}</p>
        <p>${filtering ? "Try a different search or status." : "Tap <strong>Log</strong> to add your first book, movie, or show."}</p>
      </div>`;
    return;
  }

  $("logGrid").innerHTML = filtered.map(cardHTML).join("");
}

// Broken cover image -> fall back to the inline placeholder (error events don't bubble, so use capture)
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img && img.tagName === "IMG" && !img.dataset.failed) {
    img.dataset.failed = "1";
    img.src = placeholder(img.dataset.media || "book");
  }
}, true);

/* ---------- toast (with optional Undo) ---------- */

let toastTimer = null;

function hideToast() {
  clearTimeout(toastTimer);
  $("toast").hidden = true;
}

function showToast(message, actionLabel, onAction) {
  const t = $("toast");
  clearTimeout(toastTimer);
  t.innerHTML = "";
  const span = document.createElement("span");
  span.textContent = message;
  t.appendChild(span);
  if (actionLabel && onAction) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = actionLabel;
    b.addEventListener("click", () => { onAction(); hideToast(); });
    t.appendChild(b);
  }
  t.hidden = false;
  toastTimer = setTimeout(hideToast, 6000);
}

/* ---------- overflow menu ---------- */

const menu = $("menu");
const menuBtn = $("menuBtn");

function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute("aria-expanded", String(open));
}

menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  setMenu(menu.hidden);
});

document.addEventListener("click", (e) => {
  if (!menu.hidden && !menu.contains(e.target)) setMenu(false);
});

/* ---------- modal / bottom sheet ---------- */

const logModal = $("logModal");
const entryForm = $("entryForm");
const lookupResults = $("lookupResults");
let lastFocus = null;

function syncMediaUI(media) {
  $("mediaType").value = media;
  $("lookupSource").value = media;
  $("creatorLabel").textContent = media === "book" ? "Author *" : "Network / Year *";
}

function openModal(item) {
  lastFocus = document.activeElement;
  entryForm.reset();
  lookupResults.innerHTML = "";
  $("lookupQuery").value = "";

  if (item) {
    $("modalTitle").textContent = "Edit Entry";
    $("entryId").value = item.id;
    $("coverUrl").value = item.cover || "";
    $("titleInput").value = item.title;
    $("creatorInput").value = item.creator;
    $("statusInput").value = item.status;
    $("ratingInput").value = item.rating;
    $("dateInput").value = item.date || "";
    $("reviewInput").value = item.review || "";
    syncMediaUI(item.media);
  } else {
    $("modalTitle").textContent = "Log a Book or Title";
    $("entryId").value = "";
    $("coverUrl").value = "";
    $("ratingInput").value = "4";
    $("dateInput").value = new Date().toISOString().slice(0, 10);
    syncMediaUI("book");
  }

  logModal.hidden = false;
  document.body.classList.add("modal-open");
  $("modalCard").scrollTop = 0;
  // On desktop jump straight to search; on phones don't pop the keyboard open
  if (window.matchMedia("(hover: hover) and (min-width: 641px)").matches) {
    (item ? $("titleInput") : $("lookupQuery")).focus();
  }
}

function closeModal() {
  logModal.hidden = true;
  document.body.classList.remove("modal-open");
  $("modalCard").style.transform = "";
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}

document.querySelectorAll(".js-open-log").forEach((b) => b.addEventListener("click", () => openModal()));
$("closeModalBtn").addEventListener("click", closeModal);
logModal.addEventListener("click", (e) => { if (e.target === logModal) closeModal(); });

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!menu.hidden) setMenu(false);
  else if (!logModal.hidden) closeModal();
});

// Swipe the sheet down (phones) by dragging the handle or the title bar
(function enableSheetSwipe() {
  const card = $("modalCard");
  let startY = null;
  let dy = 0;

  function start(e) {
    if (!window.matchMedia("(max-width: 640px)").matches) return;
    startY = e.touches[0].clientY;
    dy = 0;
    card.style.transition = "none";
  }
  function move(e) {
    if (startY === null) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    card.style.transform = `translateY(${dy}px)`;
  }
  function end() {
    if (startY === null) return;
    card.style.transition = "transform 0.2s ease";
    if (dy > 110) closeModal();
    card.style.transform = "";
    startY = null;
    dy = 0;
  }

  [$("sheetGrab"), $("modalHead")].forEach((el) => {
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: true });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
  });
})();

/* ---------- lookup (Open Library / TVMaze) ---------- */

let lookupItems = [];
let lookupToken = 0;

async function runLookup() {
  const source = $("lookupSource").value;
  const query = $("lookupQuery").value.trim();
  if (!query) return;

  const token = ++lookupToken;
  lookupResults.innerHTML = `<p class="lookup-note">Searching…</p>`;

  try {
    let items;
    if (source === "book") {
      const res = await fetch(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=5&fields=title,author_name,cover_i`
      );
      if (!res.ok) throw new Error("bad response");
      const data = await res.json();
      items = (data.docs || []).map((doc) => ({
        media: "book",
        title: doc.title || "Untitled",
        creator: doc.author_name ? doc.author_name[0] : "Unknown Author",
        cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ""
      }));
    } else {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("bad response");
      const data = await res.json();
      items = (data || []).slice(0, 5).map((entry) => {
        const show = entry.show || {};
        return {
          media: "screen",
          title: show.name || "Untitled",
          creator:
            show.network?.name || show.webChannel?.name ||
            (show.premiered ? show.premiered.slice(0, 4) : "Screen"),
          cover: safeUrl(show.image?.medium)
        };
      });
    }
    if (token !== lookupToken) return; // a newer search replaced this one
    renderLookupItems(items);
  } catch {
    if (token !== lookupToken) return;
    lookupResults.innerHTML = `<p class="lookup-note error">Lookup failed. You can enter the details manually below.</p>`;
  }
}

function renderLookupItems(items) {
  lookupItems = items;
  if (!items.length) {
    lookupResults.innerHTML = `<p class="lookup-note">No results found.</p>`;
    return;
  }
  lookupResults.innerHTML = items.map((item, i) => `
    <button type="button" class="lookup-item" data-index="${i}">
      <img src="${esc(item.cover || placeholder(item.media))}" alt="" loading="lazy" decoding="async" data-media="${item.media}" />
      <span class="li-text">
        <strong>${esc(item.title)}</strong>
        <small>${esc(item.creator)}</small>
      </span>
    </button>`).join("");
}

lookupResults.addEventListener("click", (e) => {
  const btn = e.target.closest(".lookup-item");
  if (!btn) return;
  const item = lookupItems[Number(btn.dataset.index)];
  if (!item) return;
  syncMediaUI(item.media);
  $("titleInput").value = item.title;
  $("creatorInput").value = item.creator;
  $("coverUrl").value = item.cover;
  lookupResults.innerHTML = "";
});

$("lookupBtn").addEventListener("click", runLookup);
$("lookupQuery").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); runLookup(); }
});
$("lookupSource").addEventListener("change", (e) => syncMediaUI(e.target.value));
$("mediaType").addEventListener("change", (e) => syncMediaUI(e.target.value));

/* ---------- save / edit / delete ---------- */

entryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const existingId = $("entryId").value;

  const payload = normalize({
    id: existingId || uid(),
    media: $("mediaType").value,
    title: $("titleInput").value,
    creator: $("creatorInput").value,
    cover: $("coverUrl").value,
    status: $("statusInput").value,
    rating: $("ratingInput").value,
    date: $("dateInput").value,
    review: $("reviewInput").value
  });
  if (!payload) return;

  if (existingId) logs = logs.map((it) => (it.id === existingId ? payload : it));
  else logs.unshift(payload);

  closeModal();
  persistAndRender();
});

$("logGrid").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const id = btn.dataset.id;
  const index = logs.findIndex((x) => x.id === id);
  if (index === -1) return;

  if (btn.dataset.action === "edit") {
    openModal(logs[index]);
  } else if (btn.dataset.action === "delete") {
    const [removed] = logs.splice(index, 1);
    persistAndRender();
    showToast(`Deleted “${removed.title}”`, "Undo", () => {
      logs.splice(Math.min(index, logs.length), 0, removed);
      persistAndRender();
    });
  }
});

/* ---------- filters ---------- */

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-pressed", "false"));
    tab.setAttribute("aria-pressed", "true");
    activeMedia = tab.dataset.media;
    renderLogs();
  });
});

$("statusFilter").addEventListener("change", (e) => {
  activeStatus = e.target.value;
  renderLogs();
});

$("searchInput").addEventListener("input", (e) => {
  searchTerm = e.target.value.trim();
  renderLogs();
});

/* ---------- JSON export / import ---------- */

$("exportBtn").addEventListener("click", () => {
  setMenu(false);
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nightstand-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("importBtn").addEventListener("click", () => {
  setMenu(false);
  $("importFile").click();
});

$("importFile").addEventListener("change", (e) => {
  const input = e.target;
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!Array.isArray(parsed)) throw new Error("not an array");
      const incoming = parsed.map(normalize).filter(Boolean);
      if (!incoming.length) throw new Error("no valid entries");
      const ok = !logs.length || confirm(`Replace your ${logs.length} current entries with ${incoming.length} from this file?`);
      if (ok) {
        logs = incoming;
        persistAndRender();
        showToast(`Imported ${incoming.length} entries`);
      }
    } catch {
      showToast("Couldn't read that backup file.");
    }
    input.value = ""; // allow re-importing the same file
  };
  reader.readAsText(file);
});

/* ---------- init ---------- */

persistAndRender();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}