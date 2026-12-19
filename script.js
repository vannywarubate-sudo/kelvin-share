
"use strict";

/* =========================================
   KELVIN SHARE - PEER TO PEER TRANSFER
========================================= */

const $ = id => document.getElementById(id);

let selectedFiles = [];
let activeFilter = "all";
let historyRecords = [];

let peer = null;
let activeConnection = null;
let receivingFiles = [];
let receivingFile = null;
let receiverReady = false;

const HISTORY_KEY = "kelvinShareHistory";
const CHUNK_SIZE = 64 * 1024;
const TRANSFER_TIMEOUT = 20000;

/* =========================================
   INITIALIZATION
========================================= */

function initialize() {
  loadHistory();
  setupNavigation();
  setupFilePicker();
  setupFilters();
  setupActions();
  buildReceiveInterface();
  renderAll();

  if (window.lucide) lucide.createIcons();
}

document.addEventListener("DOMContentLoaded", initialize);

/* =========================================
   NOTIFICATIONS
========================================= */

let toastTimer;

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

/* =========================================
   NAVIGATION
========================================= */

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

  if (navButton) navButton.classList.add("active");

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

/* =========================================
   FILE PICKER
========================================= */

function setupFilePicker() {
  $("sendBtn").addEventListener("click", openFilePicker);
  $("browseBtn").addEventListener("click", openFilePicker);

  $("fileInput").addEventListener("change", event => {
    const incoming = Array.from(event.target.files || []);

    if (!incoming.length) return;

    incoming.forEach(file => {
      const exists = selectedFiles.some(item =>
        item.name === file.name &&
        item.size === file.size &&
        item.lastModified === file.lastModified
      );

      if (!exists) {
        selectedFiles.push({
          id: createId(),
          file,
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

/* =========================================
   FILTERS
========================================= */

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

/* =========================================
   FILE INFORMATION
========================================= */

function getFileCategory(file) {
  const type = file.type || "";
  const name = file.name.toLowerCase();

  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";

  if (/\.(jpg|jpeg|png|gif|webp|svg|bmp|heic)$/.test(name))
    return "image";

  if (/\.(mp4|mov|mkv|avi|webm|3gp)$/.test(name))
    return "video";

  if (/\.(mp3|wav|aac|ogg|m4a|flac)$/.test(name))
    return "audio";

  return "document";
}

function getFileIcon(file) {
  const icons = {
    image: "image",
    video: "video",
    audio: "music",
    document: "file-text"
  };

  return icons[getFileCategory(file)] || "file";
}

function formatSize(bytes) {
  if (!bytes || bytes < 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return (bytes / Math.pow(1024, index)).toFixed(
    index === 0 ? 0 : 2
  ) + " " + units[index];
}

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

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

/* =========================================
   FILE DISPLAY
========================================= */

function renderFiles() {
  const container = $("fileList");

  const visibleFiles = selectedFiles.filter(item =>
    activeFilter === "all" ||
    getFileCategory(item.file) === activeFilter
  );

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

  container.innerHTML = visibleFiles.map(item => `
    <div class="file-item">
      <div class="file-symbol">
        <i data-lucide="${getFileIcon(item.file)}"></i>
      </div>

      <div class="file-info">
        <h4>${escapeHTML(item.file.name)}</h4>
        <p>${formatSize(item.file.size)} • ${
          getFileCategory(item.file)
        }</p>
      </div>

      <input
        class="file-check"
        type="checkbox"
        data-id="${item.id}"
        ${item.selected ? "checked" : ""}
      >
    </div>
  `).join("");

  container.querySelectorAll(".file-check").forEach(check => {
    check.addEventListener("change", () => {
      const item = selectedFiles.find(
        entry => entry.id === check.dataset.id
      );

      if (item) item.selected = check.checked;

      updateSelection();
    });
  });

  updateSelection();
  refreshIcons();
}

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

/* =========================================
   RECEIVER INTERFACE
========================================= */

function buildReceiveInterface() {
  const page = $("receivePage");

  page.innerHTML = `
    <div class="page-heading">
      <p class="eyebrow">INCOMING TRANSFERS</p>
      <h2>Receive files</h2>
      <p>Connect another device to receive files.</p>
    </div>

    <div class="connection-card" style="padding:24px;text-align:center;">

      <div class="connection-animation">
        <div class="connection-ring">
          <i data-lucide="smartphone"></i>
        </div>
      </div>

      <h3 id="receiverTitle">Ready to receive?</h3>

      <p id="receiverMessage">
        Generate a pairing ID to connect another phone.
      </p>

      <div id="receiverCode"
        style="font-size:19px;font-weight:bold;letter-spacing:1px;
        overflow-wrap:anywhere;margin:20px 0;color:#35d07f;">
      </div>

      <button id="startReceiveBtn"
        class="primary-btn full-btn"
        style="margin-top:15px;">
        Start receiving
      </button>

      <button id="copyReceiveBtn"
        class="primary-btn full-btn"
        style="margin-top:10px;display:none;">
        Copy pairing ID
      </button>

      <div id="receiverProgress" style="margin-top:20px;"></div>

    </div>

    <div class="info-card" style="margin-top:20px;">
      <i data-lucide="shield-check"></i>
      <div>
        <h4>Private connection</h4>
        <p>Only someone with your temporary pairing ID can attempt to connect.</p>
      </div>
    </div>
  `;

  $("startReceiveBtn").addEventListener("click", startReceiving);
  $("copyReceiveBtn").addEventListener("click", copyReceiverId);

  refreshIcons();
}

/* =========================================
   PEER CONNECTION
========================================= */

function checkPeerSupport() {
  if (!window.Peer) {
    showToast("Connection library failed to load. Check internet.");
    return false;
  }

  return true;
}

function closePeer() {
  receiverReady = false;

  if (activeConnection) {
    try {
      activeConnection.close();
    } catch (error) {
      console.error(error);
    }
  }

  if (peer) {
    try {
      peer.destroy();
    } catch (error) {
      console.error(error);
    }
  }

  activeConnection = null;
  peer = null;
}

/* =========================================
   START RECEIVING
========================================= */

function startReceiving() {
  if (!checkPeerSupport()) return;

  if (peer) closePeer();

  $("receiverTitle").textContent = "Creating connection...";
  $("receiverMessage").textContent = "Please wait while your pairing ID is generated.";
  $("receiverCode").textContent = "";
  $("startReceiveBtn").disabled = true;

  peer = new Peer();

  peer.on("open", id => {
    receiverReady = true;

    $("receiverTitle").textContent = "Ready to receive!";
    $("receiverMessage").textContent =
      "Enter this pairing ID on the sending phone.";

    $("receiverCode").textContent = id;

    $("startReceiveBtn").textContent = "Waiting for sender...";
    $("copyReceiveBtn").style.display = "block";

    showToast("Your receiving ID is ready.");
  });

  peer.on("connection", connection => {
    if (activeConnection) {
      connection.close();
      return;
    }

    activeConnection = connection;

    connection.on("open", () => {
      $("receiverTitle").textContent = "Device connected";
      $("receiverMessage").textContent =
        "Waiting for incoming files...";
      showToast("Sender connected!");
    });

    connection.on("data", handleIncomingData);

    connection.on("close", () => {
      activeConnection = null;

      if (receiverReady) {
        $("receiverTitle").textContent = "Ready to receive!";
        $("receiverMessage").textContent =
          "Connection closed. You can wait for another sender.";
      }
    });

    connection.on("error", error => {
      console.error(error);
      showToast("Connection error.");
    });
  });

  peer.on("error", error => {
    console.error("Receiver PeerJS error:", error);

    $("receiverTitle").textContent = "Connection problem";
    $("receiverMessage").textContent = error.message || "Unable to create connection.";

    $("startReceiveBtn").disabled = false;
    $("startReceiveBtn").textContent = "Try again";

    showToast("Unable to start receiving.");
  });
}

async function copyReceiverId() {
  const id = $("receiverCode").textContent;

  if (!id) return;

  try {
    await navigator.clipboard.writeText(id);
    showToast("Pairing ID copied.");
  } catch (error) {
    showToast("Please copy the ID manually.");
  }
}

/* =========================================
   SENDER CONNECTION
========================================= */

function setupActions() {
  $("shareBtn").addEventListener("click", openSendDialog);

  $("receiveBtn").addEventListener("click", () => {
    navigate("receivePage");
  });

  $("clearHistoryBtn").addEventListener("click", () => {
    if (!historyRecords.length) {
      showToast("History is already empty.");
      return;
    }

    if (!confirm("Clear your transfer history?")) return;

    historyRecords = [];
    localStorage.removeItem(HISTORY_KEY);

    renderHistory();
    showToast("History cleared.");
  });
}

function openSendDialog() {
  const files = getSelectedFiles();

  if (!files.length) {
    showToast("Select at least one file first.");
    return;
  }

  if (!checkPeerSupport()) return;

  const existing = $("sendDialog");
  if (existing) existing.remove();

  const dialog = document.createElement("div");
  dialog.id = "sendDialog";

  dialog.style.cssText = `
    position:fixed;
    inset:0;
    z-index:9999;
    background:rgba(0,0,0,.88);
    display:flex;
    align-items:center;
    justify-content:center;
    padding:20px;
  `;

  dialog.innerHTML = `
    <div style="
      background:#15171d;
      color:white;
      width:100%;
      max-width:420px;
      border-radius:18px;
      padding:24px;
      border:1px solid #30333d;
    ">

      <h2 style="margin:0 0 10px;">Connect to receiver</h2>

      <p style="color:#aaa;font-size:14px;">
        Enter the pairing ID displayed on the receiving phone.
      </p>

      <input
        id="receiverIdInput"
        type="text"
        autocomplete="off"
        placeholder="Paste pairing ID here"
        style="
          width:100%;
          box-sizing:border-box;
          padding:15px;
          border-radius:10px;
          border:1px solid #444;
          background:#090a0e;
          color:white;
          margin:15px 0;
          font-size:15px;
        "
      >

      <p id="sendStatus" style="color:#aaa;font-size:13px;"></p>

      <div id="sendProgress" style="
        width:100%;
        height:7px;
        background:#333;
        border-radius:10px;
        overflow:hidden;
        margin:15px 0;
        display:none;
      ">
        <div id="sendProgressBar" style="
          width:0%;
          height:100%;
          background:#35d07f;
        "></div>
      </div>

      <div style="display:flex;gap:10px;margin-top:20px;">
        <button id="cancelSendBtn" style="
          flex:1;
          padding:13px;
          border:1px solid #444;
          border-radius:10px;
          background:#252832;
          color:white;
        ">Cancel</button>

        <button id="connectSendBtn" style="
          flex:1;
          padding:13px;
          border:0;
          border-radius:10px;
          background:#35d07f;
          color:#07140c;
          font-weight:bold;
        ">Connect</button>
      </div>

    </div>
  `;

  document.body.appendChild(dialog);

  $("cancelSendBtn").addEventListener("click", () => {
    closePeer();
    dialog.remove();
  });

  $("connectSendBtn").addEventListener("click", connectToReceiver);

  $("receiverIdInput").focus();
}

function connectToReceiver() {
  const receiverId = $("receiverIdInput").value.trim();

  if (!receiverId) {
    showToast("Enter the receiver's pairing ID.");
    return;
  }

  if (peer) closePeer();

  $("connectSendBtn").disabled = true;
  $("sendStatus").textContent = "Connecting to receiver...";

  peer = new Peer();

  peer.on("open", () => {
    activeConnection = peer.connect(receiverId, {
      reliable: true
    });

    activeConnection.on("open", async () => {
      $("sendStatus").textContent = "Connected! Preparing files...";
      showToast("Connected to receiver.");

      try {
        await sendSelectedFiles(activeConnection);
      } catch (error) {
        console.error(error);
        $("sendStatus").textContent =
          "Transfer failed: " + error.message;
        showToast("Transfer failed.");
      }
    });

    activeConnection.on("data", data => {
      if (data && data.type === "ack") {
        acknowledgeChunk();
      }

      if (data && data.type === "complete") {
        $("sendStatus").textContent = "All files transferred!";
      }
    });

    activeConnection.on("error", error => {
      console.error(error);
      $("sendStatus").textContent = "Connection error.";
      $("connectSendBtn").disabled = false;
    });

    activeConnection.on("close", () => {
      $("sendStatus").textContent = "Connection closed.";
    });
  });

  peer.on("error", error => {
    console.error(error);

    $("sendStatus").textContent =
      "Unable to connect. Check the pairing ID and internet.";

    $("connectSendBtn").disabled = false;
  });
}

/* =========================================
   FILE TRANSFER - SENDER
========================================= */

let pendingAcknowledgement = null;

function acknowledgeChunk() {
  if (pendingAcknowledgement) {
    clearTimeout(pendingAcknowledgement.timer);
    pendingAcknowledgement.resolve();
    pendingAcknowledgement = null;
  }
}

function waitForAcknowledgement() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingAcknowledgement = null;
      reject(new Error("Receiver did not respond."));
    }, TRANSFER_TIMEOUT);

    pendingAcknowledgement = {
      resolve,
      reject,
      timer
    };
  });
}

async function sendSelectedFiles(connection) {
  const files = getSelectedFiles();

  if (!files.length) {
    throw new Error("No files selected.");
  }

  $("sendProgress").style.display = "block";

  const totalBytes = files.reduce(
    (sum, item) => sum + item.file.size,
    0
  );

  let transferredBytes = 0;

  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex].file;

    connection.send({
      type: "file-start",
      name: file.name,
      size: file.size,
      mime: file.type || "application/octet-stream"
    });

    let offset = 0;

    while (offset < file.size) {
      if (!connection.open) {
        throw new Error("Connection was lost.");
      }

      const end = Math.min(offset + CHUNK_SIZE, file.size);
      const chunk = await file.slice(offset, end).arrayBuffer();

      const acknowledgement = waitForAcknowledgement();

      connection.send(chunk);

      await acknowledgement;

      offset = end;
      transferredBytes += chunk.byteLength;

      updateSendProgress(
        transferredBytes,
        totalBytes,
        file.name
      );
    }

    connection.send({ type: "file-end" });
  }

  connection.send({ type: "all-complete" });

  $("sendStatus").textContent = "Transfer completed successfully!";
  $("sendProgressBar").style.width = "100%";

  saveHistory(files);

  showToast("Files transferred successfully!");
}

function updateSendProgress(done, total, fileName) {
  const percentage = total
    ? Math.round(done / total * 100)
    : 100;

  $("sendProgressBar").style.width = percentage + "%";

  $("sendStatus").textContent =
    "Sending " + fileName + " • " +
    percentage + "% • " +
    formatSize(done) + " / " + formatSize(total);
}

/* =========================================
   FILE TRANSFER - RECEIVER
========================================= */

function handleIncomingData(data) {
  if (data && typeof data === "object" && data.type) {

    if (data.type === "file-start") {
      receivingFile = {
        name: data.name,
        size: data.size,
        mime: data.mime,
        chunks: [],
        received: 0
      };

      $("receiverTitle").textContent = "Receiving file...";
      $("receiverMessage").textContent =
        "Receiving " + data.name;

      $("receiverProgress").textContent =
        "0% • " + formatSize(data.size);

      return;
    }

    if (data.type === "file-end") {
      finishReceivingFile();
      return;
    }

    if (data.type === "all-complete") {
      $("receiverTitle").textContent = "Transfer completed!";
      $("receiverMessage").textContent =
        "All incoming files have been received.";

      showToast("All files received!");
      return;
    }
  }

  if (
    receivingFile &&
    (data instanceof ArrayBuffer || data instanceof Uint8Array)
  ) {
    const chunk = data instanceof ArrayBuffer
      ? data
      : data.buffer.slice(
          data.byteOffset,
          data.byteOffset + data.byteLength
        );

    receivingFile.chunks.push(chunk);
    receivingFile.received += chunk.byteLength;

    const percentage = receivingFile.size
      ? Math.round(
          receivingFile.received / receivingFile.size * 100
        )
      : 100;

    $("receiverProgress").textContent =
      percentage + "% • " +
      formatSize(receivingFile.received) +
      " / " + formatSize(receivingFile.size);

    if (activeConnection && activeConnection.open) {
      activeConnection.send({ type: "ack" });
    }
  }
}

function finishReceivingFile() {
  if (!receivingFile) return;

  const file = new Blob(receivingFile.chunks, {
    type: receivingFile.mime
  });

  const url = URL.createObjectURL(file);

  const link = document.createElement("a");
  link.href = url;
  link.download = receivingFile.name;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 60000);

  receivingFiles.push(receivingFile.name);

  $("receiverProgress").textContent =
    "Received: " + receivingFile.name;

  receivingFile = null;

  showToast("File received: " + receivingFiles[receivingFiles.length - 1]);
}

/* =========================================
   HISTORY
========================================= */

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
    method: "Peer-to-peer"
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
        <h4>${record.count} file(s) transferred</h4>
        <p>${escapeHTML(record.names.slice(0, 2).join(", "))}${
          record.names.length > 2 ? " and more" : ""
        }</p>
        <p>${formatDate(record.date)} • ${formatSize(record.size)}</p>
      </div>
    </div>
  `;

  container.innerHTML = historyRecords.map(renderRecord).join("");

  recent.innerHTML = historyRecords
    .slice(0, 3)
    .map(renderRecord)
    .join("");

  refreshIcons();
}

/* =========================================
   RENDER
========================================= */

function renderAll() {
  renderFiles();
  renderHistory();
  updateSelection();
  refreshIcons();
}

function refreshIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}
