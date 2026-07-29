import test from "node:test";
import assert from "node:assert/strict";

import {
  artifactIdFromUrl,
  chooseArtifactFrame,
  chooseTitle,
  makeFilename,
  sanitizeFilename,
} from "../lib.js";

const ARTIFACT_ID = "4326cedb-2cbe-4786-9824-9d2b5a93d78b";

test("extracts an artifact id only from supported Claude URLs", () => {
  assert.equal(
    artifactIdFromUrl(`https://claude.ai/code/artifact/${ARTIFACT_ID}`),
    ARTIFACT_ID,
  );
  assert.equal(artifactIdFromUrl(`https://example.com/code/artifact/${ARTIFACT_ID}`), "");
  assert.equal(artifactIdFromUrl("not a URL"), "");
});

test("sanitizes filenames across common desktop filesystems", () => {
  assert.equal(sanitizeFilename('Report: Q3 / "final"?'), "Report- Q3 - -final--");
  assert.equal(sanitizeFilename("...   "), "claude-artifact");
});

test("creates a useful fallback filename", () => {
  assert.equal(makeFilename("Claude Artifact", ARTIFACT_ID), "Claude artifact-4326cedb.html");
  assert.equal(makeFilename("Sales dashboard", ARTIFACT_ID), "Sales dashboard-4326cedb.html");
});

test("prefers the versioned artifact content frame", () => {
  const shell = {
    frameId: 0,
    result: {
      kind: "artifact-shell",
      title: "Example",
      url: `https://claude.ai/code/artifact/${ARTIFACT_ID}`,
    },
  };
  const genericContent = {
    frameId: 2,
    result: {
      kind: "artifact-content",
      title: "Example",
      url: `https://${ARTIFACT_ID}.frame.claudeusercontent.com/other`,
      html: "<html>generic</html>",
    },
  };
  const versionedContent = {
    frameId: 3,
    result: {
      kind: "artifact-content",
      title: "Example",
      url: `https://${ARTIFACT_ID}.frame.claudeusercontent.com/_f/version/`,
      html: "<html>versioned</html>",
    },
  };

  assert.equal(chooseArtifactFrame([shell, genericContent, versionedContent]).frameId, 3);
});

test("prefers the artifact shell title over the inner document title", () => {
  assert.equal(
    chooseTitle([
      { result: { kind: "artifact-content", title: "Vite + React" } },
      { result: { kind: "artifact-shell", title: "Revenue Explorer" } },
    ]),
    "Revenue Explorer",
  );
});
