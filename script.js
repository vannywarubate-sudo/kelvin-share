
"use strict";

/* =================================
   KELVIN SHARE - APPLICATION ENGINE
================================= */

const $ = (id) => document.getElementById(id);

let selectedFiles = [];
let activeFilter = "all";
let historyRecords = [];

const HISTORY_KEY = "kelvinShareHistory";

/* =================================
   INITIALIZATION
================================= */

function initialize() {
  loadHistory();
  setupNavigation();
  setupFilePicker();
  setupFilters();
  setupActions();
  renderAll();

  if (window.lucide) {
    lucide.createIcons();
  }
}

document.addEventListener("DOMContentLoaded", initialize);

/* =================================
   NOTIFICATIONS
================================= */

let toastTimer;

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

/* =================================
   NAVIGATION
================================= */

function navigate(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.remove("active");
  });

  const page = $(pageId);

  if (!page) return;

  page.classList.add("active");

  const navButton = document.querySelector(
    `.nav-item[data-page="${pageId}"]`
  );

  if (navButton) {
    navButton.classList.add("active");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });

  renderAll();
}

function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    if (button.classList.contains("nav-item")) return;

    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });

  $("settingsBtn").addEventListener("click", () => {
    navigate("settingsPage");
  });
}

/* =================================
   FILE PICKER
================================= */

function setupFilePicker() {
  $("sendBtn").addEventListener("click", () => {
    openFilePicker();
  });

  $("browseBtn").addEventListener("click", () => {
    openFilePicker();
  });

  $("fileInput").addEventListener("change", event => {
    const incoming = Array.from(event.target.files || []);

    if (!incoming.length) return;

    incoming.forEach(file => {
      const alreadyExists = selectedFiles.some(
        item =>
          item.name === file.name &&
          item.size === file.size &&
          item.lastModified === file.lastModified
      );

      if (!alreadyExists) {
        selectedFiles.push({
          id: createId(),
          file: file,
          selected: true
        });
      }
    });

    event.target.value = "";

    navigate("filesPage");

    renderAll();

    showToast(incoming.length + " file(s) added");
  });
}

function openFilePicker() {
  $("fileInput").click();
}

/* =================================
   FILTERS
================================= */

function setupFilters() {
  document.querySelectorAll(".filter-tab").forEach(button => {
    button.addEventListener("click", () => {
      setFilter(button.dataset.filter);
    });
  });

  document.querySelectorAll(".category-card").forEach(button => {
    button.addEventListener("click", () => {
      navigate("filesPage");
      setFilter(button.dataset.filter);
    });
  });
}

function setFilter(filter) {
  activeFilter = filter;

  document.querySelectorAll(".filter-tab").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === filter
    );
  });

  renderFiles();
}

/* =================================
   FILE CLASSIFICATION
================================= */

function getFileCategory(file) {
  const type = file.type || "";
  const name = file.name.toLowerCase();

  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";

  if (
    /\.(jpg|jpeg|png|gif|webp|svg|bmp|heic)$/.test(name)
  ) return "image";

  if (
    /\.(mp4|mov|mkv|avi|webm|3gp)$/.test(name)
  ) return "video";

  if (
    /\.(mp3|wav|aac|ogg|m4a|flac)$/.test(name)
  ) return "audio";

  return "document";
}

function getFileIcon(file) {
  const category = getFileCategory(file);

  const icons = {
    image: "image",
    video: "video",
    audio: "music",
    document: "file-text"
  };

  return icons[category] || "file";
}

/* =================================
   FILE SIZE
================================= */

function formatSize(bytes) {
  if (!bytes || bytes < 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  const size = bytes / Math.pow(1024, index);

  return size.toFixed(index === 0 ? 0 : 2) +
    " " + units[index];
}

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

/* =================================
   SAFE HTML
================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}

/* =================================
   RENDER FILES
================================= */

function renderFiles() {
  const container = $("fileList");

  const visibleFiles = selectedFiles.filter(item => {
    return activeFilter === "all" ||
      getFileCategory(item.file) === activeFilter;
  });

  const totalSize = selectedFiles.reduce(
    (total, item) => total + item.file.size,
    0
  );

  $("fileSummary").textContent =
    selectedFiles.length + " files selected • " +
    formatSize(totalSize);

  if (!visibleFiles.length) {
    container.innerHTML = `
      <div class="empty-state">
        <i data-lucide="folder-open"></i>
        <p>${selectedFiles.length
          ? "No files in this category."
          : "Your selected files will appear here."}</p>
      </div>
    `;

    updateSelection();
    refreshIcons();
    return;
  }

  container.innerHTML = visibleFiles.map(item => {
    const file = item.file;

    return `
      <div class="file-item">
        <div class="file-symbol">
          <i data-lucide="${getFileIcon(file)}"></i>
        </div>

        <div class="file-info">
          <h4>${escapeHTML(file.name)}</h4>
          <p>${formatSize(file.size)} • ${
            getFileCategory(file)
          }</p>
        </div>

        <input
          class="file-check"
          type="checkbox"
          data-id="${item.id}"
          ${item.selected ? "checked" : ""}
          aria-label="Select ${escapeHTML(file.name)}"
        >
      </div>
    `;
  }).join("");

  container.querySelectorAll(".file-check").forEach(check => {
    check.addEventListener("change", () => {
      const item = selectedFiles.find(
        entry => entry.id === check.dataset.id
      );

      if (item) {
        item.selected = check.checked;
      }

      updateSelection();
    });
  });

  updateSelection();
  refreshIcons();
}

/* =================================
   SELECTION MANAGEMENT
================================= */

function getSelectedFiles() {
  return selectedFiles.filter(item => item.selected);
}

function updateSelection() {
  const selected = getSelectedFiles();

  const size = selected.reduce(
    (total, item) => total + item.file.size,
    0
  );

  $("selectedCount").textContent =
    selected.length + (selected.length === 1 ? " file" : " files");

  $("selectedSize").textContent = formatSize(size);

  $("selectionBar").classList.toggle(
    "show",
    selected.length > 0
  );
}

/* =================================
   SHARE FILES
================================= */

async function shareSelectedFiles() {
  const selected = getSelectedFiles();

  if (!selected.length) {
    showToast("Select at least one file.");
    return;
  }

  const files = selected.map(item => item.file);

  const shareButton = $("shareBtn");

  shareButton.disabled = true;

  try {
    if (
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files })
    ) {
      await navigator.share({
        title: "Kelvin Share",
        text: "Files shared using Kelvin Share.",
        files: files
      });

      saveHistory(selected);

      showToast("Sharing completed successfully.");
    } else {
      downloadFiles(selected);

      saveHistory(selected);

      showToast("Files prepared for download.");
    }

  } catch (error) {
    if (error.name === "AbortError") {
      showToast("Sharing cancelled.");
    } else {
      console.error(error);
      showToast("Unable to share these files.");
    }

  } finally {
    shareButton.disabled = false;
  }
}

function downloadFiles(items) {
  items.forEach((item, index) => {
    setTimeout(() => {
      const url = URL.createObjectURL(item.file);

      const link = document.createElement("a");

      link.href = url;
      link.download = item.file.name;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 30000);

    }, index * 350);
  });
}

/* =================================
   HISTORY STORAGE
================================= */

function loadHistory() {
  try {
    const saved = localStorage.getItem(HISTORY_KEY);

    historyRecords = saved ? JSON.parse(saved) : [];

    if (!Array.isArray(historyRecords)) {
      historyRecords = [];
    }

  } catch (error) {
    historyRecords = [];
  }
}

function saveHistory(items) {
  const record = {
    id: createId(),
    date: new Date().toISOString(),
    count: items.length,
    size: items.reduce(
      (total, item) => total + item.file.size,
      0
    ),
    names: items.map(item => item.file.name),
    method: "Share"
  };

  historyRecords.unshift(record);

  historyRecords = historyRecords.slice(0, 100);

  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(historyRecords)
    );
  } catch (error) {
    console.error("History storage error:", error);
  }

  renderHistory();
}

/* =================================
   HISTORY DISPLAY
================================= */

function formatDate(date) {
  const parsed = new Date(date);

  if (isNaN(parsed.getTime())) return "Unknown date";

  return parsed.toLocaleString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function renderHistory() {
  const container = $("historyList");
  const recent = $("recentActivity");

  const totalFiles = historyRecords.reduce(
    (total, record) => total + record.count,
    0
  );

  $("totalShares").textContent = historyRecords.length;
  $("totalFiles").textContent = totalFiles;

  if (!historyRecords.length) {
    const empty = `
      <div class="empty-state">
        <i data-lucide="history"></i>
        <p>No sharing history yet.</p>
      </div>
    `;

    container.innerHTML = empty;
    recent.innerHTML = empty;

    refreshIcons();
    return;
  }

  const renderRecord = record => `
    <div class="activity-item">
      <div class="activity-symbol">
        <i data-lucide="share-2"></i>
      </div>
      <div class="activity-info">
        <h4>${record.count} file(s) shared</h4>
        <p>${escapeHTML(record.names.slice(0, 2).join(", "))}${
          record.names.length > 2 ? " and more" : ""
        }</p>
        <p>${formatDate(record.date)} • ${formatSize(record.size)}</p>
      </div>
    </div>
  `;

  container.innerHTML = historyRecords
    .map(renderRecord)
    .join("");

  recent.innerHTML = historyRecords
    .slice(0, 3)
    .map(renderRecord)
    .join("");

  refreshIcons();
}

/* =================================
   BUTTON ACTIONS
================================= */

function setupActions() {
  $("shareBtn").addEventListener(
    "click",
    shareSelectedFiles
  );

  $("receiveBtn").addEventListener("click", () => {
    navigate("receivePage");
  });

  $("clearHistoryBtn").addEventListener("click", () => {
    if (!historyRecords.length) {
      showToast("History is already empty.");
      return;
    }

    const confirmed = confirm(
      "Are you sure you want to clear your transfer history?"
    );

    if (!confirmed) return;

    historyRecords = [];

    localStorage.removeItem(HISTORY_KEY);

    renderHistory();

    showToast("History cleared.");
  });
}

/* =================================
   RENDER EVERYTHING
================================= */

function renderAll() {
  renderFiles();
  renderHistory();
  updateSelection();
  refreshIcons();
}

/* =================================
   ICON REFRESH
================================= */

function refreshIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}
