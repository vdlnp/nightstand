const STORAGE_KEY = "nightstand_logs_v1";


const DEFAULT_LOGS = [
  {
    id: "init-1",
    media: "book",
    title: "Piranesi",
    creator: "Susanna Clarke",
    cover: "https://covers.openlibrary.org/b/id/10398154-M.jpg",
    status: "finished",
    rating: 5,
    date: "2026-10-18",
    review: "Calm, mysterious, and unforgettable atmosphere from page one."
  },
  {
    id: "init-2",
    media: "screen",
    title: "Severance",
    creator: "Apple TV+ / Dan Erickson",
    cover: "https://static.tvmaze.com/uploads/images/medium_portrait/393/984223.jpg",
    status: "finished",
    rating: 4.5,
    date: "2026-11-02",
    review: "Sharp editing, eerie corporate design, and a killer finale."
  }
];

let logs = JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_LOGS;
let activeMedia = "all";
let activeStatus = "all";

const logGrid = document.getElementById("logGrid");
const logModal = document.getElementById("logModal");
const entryForm = document.getElementById("entryForm");
const lookupResults = document.getElementById("lookupResults");

function persistAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  renderStats();
  renderLogs();
}

function renderStats() {
  document.getElementById("statTotal").textContent = logs.length;
  document.getElementById("statBooks").textContent = logs.filter(x => x.media === "book").length;
  document.getElementById("statScreen").textContent = logs.filter(x => x.media === "screen").length;
  document.getElementById("statFinished").textContent = logs.filter(x => x.status === "finished").length;
}

function statusLabel(status) {
  if (status === "finished") return "Finished";
  if (status === "in-progress") return "In Progress";
  return "Want to Try";
}

function renderLogs() {
  const filtered = logs.filter(item => {
    const mediaOk = activeMedia === "all" || item.media === activeMedia;
    const statusOk = activeStatus === "all" || item.status === activeStatus;
    return mediaOk && statusOk;
  });

  if (!filtered.length) {
    logGrid.innerHTML = `<p style="color: var(--muted);">No entries match this filter yet.</p>`;
    return;
  }

  logGrid.innerHTML = filtered.map(item => {
    const stars = item.rating > 0 ? `★ ${item.rating} / 5` : "Unrated";
    const placeholder = "https://via.placeholder.com/62x92/202731/8d99a8?text=No+Art";

    return `
      <article class="entry-card">
        <div class="entry-top">
          <img class="entry-cover" src="${item.cover || placeholder}" alt="${item.title}" />
          <div>
            <div class="entry-badges">
              <span class="tag ${item.media === "book" ? "tag-book" : "tag-screen"}">
                ${item.media === "book" ? "Book" : "Movie / Show"}
              </span>
              <span class="tag tag-status">${statusLabel(item.status)}</span>
            </div>
            <h3 class="entry-title">${item.title}</h3>
            <div class="entry-creator">${item.creator}</div>
            <div class="entry-rating">${stars}</div>
          </div>
        </div>

        <p class="entry-review">${item.review || "No notes written."}</p>

        <div class="entry-foot">
          <span>${item.date || ""}</span>
          <div>
            <button class="link-btn" onclick="editEntry('${item.id}')">Edit</button>
            <button class="link-btn danger" onclick="deleteEntry('${item.id}')">Delete</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

// Search Open Library (books) or TVMaze (shows/movies)
async function runLookup() {
  const source = document.getElementById("lookupSource").value;
  const query = document.getElementById("lookupQuery").value.trim();
  if (!query) return;

  lookupResults.innerHTML = `<p style="font-size:0.8rem; color:var(--muted);">Searching...</p>`;

  try {
    if (source === "book") {
      const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=4`);
      const data = await res.json();
      const items = (data.docs || []).map(doc => ({
        media: "book",
        title: doc.title || "Untitled",
        creator: doc.author_name ? doc.author_name[0] : "Unknown Author",
        cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : ""
      }));
      renderLookupItems(items);
    } else {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      const items = (data || []).slice(0, 4).map(entry => {
        const show = entry.show || {};
        return {
          media: "screen",
          title: show.name || "Untitled",
          creator: show.network?.name || show.webChannel?.name || (show.premiered ? show.premiered.slice(0, 4) : "Screen"),
          cover: show.image?.medium || ""
        };
      });
      renderLookupItems(items);
    }
  } catch {
    lookupResults.innerHTML = `<p style="font-size:0.8rem; color:var(--danger);">Lookup failed. Enter details manually below.</p>`;
  }
}

function renderLookupItems(items) {
  if (!items.length) {
    lookupResults.innerHTML = `<p style="font-size:0.8rem; color:var(--muted);">No results found.</p>`;
    return;
  }

  lookupResults.innerHTML = items.map(item => `
    <div class="lookup-item" onclick='pickLookup(${JSON.stringify(item)})'>
      <img src="${item.cover || "https://via.placeholder.com/30x44/202731/8d99a8?text=?"}" alt="" />
      <div>
        <strong>${item.title}</strong>
        <div style="font-size:0.76rem; color:var(--muted);">${item.creator}</div>
      </div>
    </div>
  `).join("");
}

window.pickLookup = function(item) {
  document.getElementById("mediaType").value = item.media;
  document.getElementById("titleInput").value = item.title;
  document.getElementById("creatorInput").value = item.creator;
  document.getElementById("coverUrl").value = item.cover;
  lookupResults.innerHTML = "";
};

window.editEntry = function(id) {
  const item = logs.find(x => x.id === id);
  if (!item) return;

  document.getElementById("modalTitle").textContent = "Edit Entry";
  document.getElementById("entryId").value = item.id;
  document.getElementById("mediaType").value = item.media;
  document.getElementById("titleInput").value = item.title;
  document.getElementById("creatorInput").value = item.creator;
  document.getElementById("coverUrl").value = item.cover || "";
  document.getElementById("statusInput").value = item.status;
  document.getElementById("ratingInput").value = item.rating;
  document.getElementById("dateInput").value = item.date || "";
  document.getElementById("reviewInput").value = item.review || "";
  lookupResults.innerHTML = "";
  logModal.classList.remove("hidden");
};

window.deleteEntry = function(id) {
  logs = logs.filter(x => x.id !== id);
  persistAndRender();
};

// Modal & Form Events
document.getElementById("openLogBtn").addEventListener("click", () => {
  document.getElementById("modalTitle").textContent = "Log a Book or Title";
  entryForm.reset();
  document.getElementById("entryId").value = "";
  document.getElementById("coverUrl").value = "";
  document.getElementById("dateInput").value = new Date().toISOString().slice(0, 10);
  lookupResults.innerHTML = "";
  logModal.classList.remove("hidden");
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
  logModal.classList.add("hidden");
});

document.getElementById("lookupBtn").addEventListener("click", runLookup);
document.getElementById("lookupQuery").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    runLookup();
  }
});

entryForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const existingId = document.getElementById("entryId").value;

  const payload = {
    id: existingId || Date.now().toString(),
    media: document.getElementById("mediaType").value,
    title: document.getElementById("titleInput").value.trim(),
    creator: document.getElementById("creatorInput").value.trim(),
    cover: document.getElementById("coverUrl").value.trim(),
    status: document.getElementById("statusInput").value,
    rating: parseFloat(document.getElementById("ratingInput").value) || 0,
    date: document.getElementById("dateInput").value,
    review: document.getElementById("reviewInput").value.trim()
  };

  if (existingId) {
    logs = logs.map(item => (item.id === existingId ? payload : item));
  } else {
    logs.unshift(payload);
  }

  logModal.classList.add("hidden");
  persistAndRender();
});

// Filters
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    activeMedia = tab.dataset.media;
    renderLogs();
  });
});

document.getElementById("statusFilter").addEventListener("change", (e) => {
  activeStatus = e.target.value;
  renderLogs();
});

// JSON Export / Import
document.getElementById("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nightstand-backup.json";
  a.click();
});

document.getElementById("importFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (Array.isArray(parsed)) {
        logs = parsed;
        persistAndRender();
      }
    } catch {
      alert("Could not read that JSON file.");
    }
  };
  reader.readAsText(file);
});

persistAndRender();