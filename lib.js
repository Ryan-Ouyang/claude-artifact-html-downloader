export function artifactIdFromUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "claude.ai") return "";

    const match = parsed.pathname.match(
      /^\/code\/artifact\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i,
    );
    return match?.[1] ?? "";
  } catch {
    return "";
  }
}

export function isSupportedPage(url) {
  return Boolean(artifactIdFromUrl(url));
}

export function sanitizeFilename(value, fallback = "claude-artifact") {
  const sanitized = String(value ?? "")
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 120);

  return sanitized || fallback;
}

export function makeFilename(title, artifactId) {
  const ignoredTitles = new Set(["Claude", "Claude Artifact", "Untitled"]);
  const usableTitle = title && !ignoredTitles.has(title.trim()) ? title : "Claude artifact";
  const shortId = artifactId ? artifactId.slice(0, 8) : "download";
  return `${sanitizeFilename(usableTitle)}-${shortId}.html`;
}

export function chooseArtifactFrame(injectionResults) {
  const candidates = (injectionResults ?? [])
    .filter(({ result }) => result?.kind === "artifact-content" && result?.html)
    .map((entry) => {
      const url = new URL(entry.result.url);
      const score =
        (url.hostname.endsWith(".frame.claudeusercontent.com") ? 1_000 : 500) +
        (url.pathname.startsWith("/_f/") ? 100 : 0) +
        Math.min(entry.result.html.length / 100_000, 20);
      return { ...entry, score };
    })
    .sort((a, b) => b.score - a.score);

  return candidates[0] ?? null;
}

export function chooseTitle(injectionResults, fallback = "Claude artifact") {
  const shellTitle = (injectionResults ?? [])
    .map(({ result }) => result)
    .find((result) => result?.kind === "artifact-shell" && result.title)?.title;

  if (shellTitle && !["Claude", "Claude Artifact"].includes(shellTitle.trim())) {
    return shellTitle.trim();
  }

  const contentTitle = (injectionResults ?? [])
    .map(({ result }) => result)
    .find((result) => result?.kind === "artifact-content" && result.title)?.title;

  return contentTitle?.trim() || fallback;
}
