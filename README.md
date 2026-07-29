# Claude Artifact HTML Downloader

Download the HTML source behind a Claude artifact with one toolbar click.

## Install

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select this `claude-artifact-downloader` folder.
5. Pin the extension for easiest access.

## Use

1. Open a URL like `https://claude.ai/code/artifact/<artifact-id>`.
2. Wait for the artifact preview to appear.
3. Click the extension icon.

The HTML is saved to your normal Downloads folder. A green check badge and a toast confirm success. You can also use **Alt+Shift+H** (Option+Shift+H on macOS).

## What gets downloaded

The extension targets Claude's inner `*.frame.claudeusercontent.com` frame, not the surrounding Claude page. It refetches and saves the exact served HTML when possible. If that request is unavailable, it falls back to a doctype-preserving snapshot of the current artifact DOM.

Linked scripts, styles, fonts, images, APIs, and other external resources are not embedded into the file. They may still require network access, authentication, or Claude's runtime when the downloaded file is opened.

## Privacy and permissions

The extension only requests script access on Claude artifact pages and Claude's artifact-content host. It sends no data anywhere; the captured HTML stays inside the browser and is written directly to Downloads.

## Development

Run the small unit test suite with:

```sh
npm test
```
