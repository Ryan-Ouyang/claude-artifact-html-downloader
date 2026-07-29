import {
  artifactIdFromUrl,
  chooseArtifactFrame,
  chooseTitle,
  isSupportedPage,
  makeFilename,
} from "./lib.js";

const RETRY_COUNT = 12;
const RETRY_DELAY_MS = 350;

chrome.action.onClicked.addListener((tab) => {
  downloadFromTab(tab).catch((error) => handleFailure(tab, error));
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "download-artifact") return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  downloadFromTab(tab).catch((error) => handleFailure(tab, error));
});

async function downloadFromTab(tab) {
  if (!tab?.id || !isSupportedPage(tab.url)) {
    throw new Error("Open a Claude artifact page first.");
  }

  await setBadge(tab.id, "…", "#C15F3C");

  let injectionResults = [];
  let artifactFrame = null;

  for (let attempt = 0; attempt < RETRY_COUNT; attempt += 1) {
    injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: readFrame,
    });

    artifactFrame = chooseArtifactFrame(injectionResults);
    if (artifactFrame) break;
    await delay(RETRY_DELAY_MS);
  }

  if (!artifactFrame) {
    throw new Error("The artifact preview is not ready. Wait a moment and try again.");
  }

  const artifactId = artifactIdFromUrl(tab.url);
  const title = chooseTitle(injectionResults);
  const filename = makeFilename(title, artifactId);

  await chrome.scripting.executeScript({
    target: { tabId: tab.id, frameIds: [0] },
    func: downloadHtml,
    args: [artifactFrame.result.html, filename],
  });

  await setBadge(tab.id, "✓", "#2F855A");
  await showToast(tab.id, `Downloaded ${filename}`, "success");
  scheduleBadgeClear(tab.id);
}

async function readFrame() {
  const hostname = location.hostname;
  const isArtifactContent = hostname.endsWith(".claudeusercontent.com");
  const isArtifactShell =
    hostname === "claude.ai" && /^\/code\/artifact\//.test(location.pathname);

  if (!isArtifactContent) {
    return {
      kind: isArtifactShell ? "artifact-shell" : "other",
      title: document.title,
      url: location.href,
    };
  }

  let html = "";

  try {
    const response = await fetch(location.href, {
      cache: "no-store",
      credentials: "include",
    });

    if (response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("text/html") || contentType.includes("application/xhtml+xml")) {
        html = await response.text();
      }
    }
  } catch {
    // A serialized DOM snapshot below is a reliable fallback when refetching is blocked.
  }

  if (!html) {
    const doctype = document.doctype ? serializeDoctype(document.doctype) : "<!DOCTYPE html>";
    html = `${doctype}\n${document.documentElement.outerHTML}`;
  }

  return {
    kind: "artifact-content",
    html,
    title: document.title,
    url: location.href,
  };

  function serializeDoctype(doctype) {
    let value = `<!DOCTYPE ${doctype.name}`;
    if (doctype.publicId) value += ` PUBLIC "${doctype.publicId}"`;
    if (doctype.systemId) value += doctype.publicId ? ` "${doctype.systemId}"` : ` SYSTEM "${doctype.systemId}"`;
    return `${value}>`;
  }
}

function downloadHtml(html, filename) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = objectUrl;
  link.download = filename;
  link.style.display = "none";
  document.documentElement.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

async function showToast(tabId, message, kind) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      func: (text, toastKind) => {
        const existing = document.getElementById("claude-artifact-downloader-toast");
        existing?.remove();

        const host = document.createElement("div");
        host.id = "claude-artifact-downloader-toast";
        host.style.cssText = [
          "position:fixed",
          "right:20px",
          "bottom:20px",
          "z-index:2147483647",
          "pointer-events:none",
        ].join(";");

        const root = host.attachShadow({ mode: "closed" });
        const toast = document.createElement("div");
        toast.textContent = text;
        toast.style.cssText = [
          "max-width:360px",
          "padding:12px 16px",
          "border-radius:12px",
          "box-shadow:0 8px 28px rgba(0,0,0,.22)",
          "font:600 13px/1.35 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif",
          "color:white",
          `background:${toastKind === "success" ? "#277653" : "#B42318"}`,
        ].join(";");
        root.append(toast);
        document.documentElement.append(host);
        setTimeout(() => host.remove(), 4_000);
      },
      args: [message, kind],
    });
  } catch {
    // The toolbar badge still communicates the result if the page navigated away.
  }
}

async function handleFailure(tab, error) {
  console.error("Claude Artifact HTML Downloader:", error);

  if (tab?.id) {
    await setBadge(tab.id, "!", "#B42318");
    await showToast(tab.id, error?.message || "Could not download this artifact.", "error");
    scheduleBadgeClear(tab.id);
  }
}

async function setBadge(tabId, text, color) {
  await Promise.all([
    chrome.action.setBadgeText({ tabId, text }),
    chrome.action.setBadgeBackgroundColor({ tabId, color }),
  ]);
}

function scheduleBadgeClear(tabId) {
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {}), 3_500);
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
