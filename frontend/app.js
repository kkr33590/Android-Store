
const form = document.getElementById("searchForm");
const input = document.getElementById("playUrl");
const button = document.getElementById("searchBtn");
const buttonText = document.getElementById("buttonText");
const statusBox = document.getElementById("status");
const results = document.getElementById("results");

function showStatus(message, type = "") {
  statusBox.textContent = message;
  statusBox.className = "status " + type;
}

function escapeText(value) {
  return String(value ?? "");
}

function renderApp(app) {
  document.getElementById("appName").textContent =
    app.name || "Unknown application";

  document.getElementById("packageName").textContent =
    app.packageName || "";

  document.getElementById("developer").textContent =
    app.developer || "Developer information unavailable";

  document.getElementById("version").textContent =
    app.version || "Unknown";

  document.getElementById("versionCode").textContent =
    app.versionCode ?? "Unknown";

  document.getElementById("metadataSource").textContent =
    app.metadataSource || "Package ID only";

  const icon = document.getElementById("appIcon");
  icon.replaceChildren();

  if (app.icon && app.icon.startsWith("https://")) {
    const img = document.createElement("img");
    img.src = app.icon;
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => {
      icon.textContent = "A";
    };
    icon.appendChild(img);
  } else {
    icon.textContent = (app.name || "A").charAt(0).toUpperCase();
  }

  const playLink = document.getElementById("playLink");
  playLink.href = app.playUrl;
}

function renderSources(sources) {
  const list = document.getElementById("sourceList");
  const empty = document.getElementById("noSources");

  list.replaceChildren();

  document.getElementById("sourceCount").textContent =
    `${sources.length} found`;

  empty.classList.toggle("hidden", sources.length > 0);

  sources.forEach(source => {
    const card = document.createElement("article");
    card.className = "source-card";

    const details = document.createElement("div");
    details.className = "source-details";

    const title = document.createElement("h3");
    title.textContent = source.title || source.source;

    const description = document.createElement("p");
    description.textContent =
      source.version
        ? `Version: ${source.version}`
        : "Version information unavailable";

    const type = document.createElement("span");
    type.className = "source-type";
    type.textContent = source.source;

    details.append(title, description, type);

    const link = document.createElement("a");
    link.className = "source-button";
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = source.downloadAvailable
      ? "View release ↗"
      : "View source ↗";

    card.append(details, link);
    list.appendChild(card);
  });
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  const url = input.value.trim();

  if (!url) {
    showStatus("Please paste a Google Play Store URL.", "error");
    return;
  }

  button.disabled = true;
  buttonText.textContent = "Searching...";
  results.classList.add("hidden");
  showStatus("Checking the app and supported sources...");

  try {
    const response = await fetch(
      `/api/resolve?url=${encodeURIComponent(url)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Search failed.");
    }

    renderApp(data.app);
    renderSources(data.sources || []);

    results.classList.remove("hidden");

    if (data.sources?.length) {
      showStatus(
        `Found ${data.sources.length} supported source(s).`,
        "success"
      );
    } else {
      showStatus(
        "App identified, but no supported APK release was found.",
        ""
      );
    }

    results.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    showStatus(
      error.message || "Something went wrong. Please try again.",
      "error"
    );
  } finally {
    button.disabled = false;
    buttonText.textContent = "Search App";
  }
});
