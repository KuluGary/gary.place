import assert from "node:assert/strict";
import test from "node:test";
import { geminiMedia } from "./gemini-media.js";

const inputPath = "src/blog/example-post/en/index.md";

test("turns paired image shortcodes into links to the source assets", () => {
  const markdown = `{% image section=category, slug=postSlug %}
cover.png | Cover art | A caption | pixelated
{% endimage %}`;

  assert.equal(
    geminiMedia(markdown, inputPath),
    "=> /~gary/blog/example-post/assets/cover.png Cover art",
  );
});

test("turns paired audio shortcodes into links", () => {
  const markdown = `{% audio section=category, slug=postSlug %}
theme.wav | Main theme | Artist
{% endaudio %}`;

  assert.equal(
    geminiMedia(markdown, inputPath),
    "=> /~gary/blog/example-post/assets/theme.wav Main theme",
  );
});

test("converts embedded iframes to links and normalizes YouTube embeds", () => {
  const markdown = '<iframe src="https://www.youtube.com/embed/abc123?start=83" title="YouTube video player"></iframe>';

  assert.equal(
    geminiMedia(markdown, inputPath),
    "=> https://www.youtube.com/watch?v=abc123&t=83s Watch on YouTube",
  );
});

test("turns audio figures into links and leaves fenced examples untouched", () => {
  const markdown = [
    "<figure><figcaption>Theme</figcaption><audio controls src=\"./assets/theme.wav\"></audio></figure>",
    "",
    "```html",
    '<iframe src="https://example.com"></iframe>',
    "```",
  ].join("\n");

  assert.equal(
    geminiMedia(markdown, inputPath),
    [
      "=> /~gary/blog/example-post/assets/theme.wav Theme",
      "",
      "```html",
      '<iframe src="https://example.com"></iframe>',
      "```",
    ].join("\n"),
  );
});

test("turns raw images and source-based audio elements into links", () => {
  const markdown = [
    '<img src="./assets/cover.png" alt="Cover art">',
    '<audio><source src="./assets/theme.wav"></audio>',
  ].join("\n");

  assert.equal(
    geminiMedia(markdown, inputPath),
    [
      "=> /~gary/blog/example-post/assets/cover.png Cover art",
      "=> /~gary/blog/example-post/assets/theme.wav Listen to audio",
    ].join("\n"),
  );
});

test("converts CodePen embeds and strips their surrounding HTML", () => {
  const markdown = '<p class="codepen"><span>See the Pen <a href="https://codepen.io/gary/pen/demo">Leaflet JS</a></span></p><script async src="https://codepen.io/embed.js"></script>';

  assert.equal(
    geminiMedia(markdown, inputPath),
    "=> https://codepen.io/gary/pen/demo View on CodePen",
  );
});

test("preserves quoted embed text and links without leaking HTML", () => {
  const markdown = '<blockquote><p>A useful quote <a href="https://example.com/post">from this post</a></p>&mdash; Author <a href="https://example.com/source">Source</a></blockquote><script>widget()</script>';

  assert.equal(
    geminiMedia(markdown, inputPath),
    '> A useful quote [from this post](https://example.com/post) — Author [Source](https://example.com/source)',
  );
});

test("resolves linked Markdown images to the public post asset path", () => {
  const markdown = `[![Map screenshot](./assets/map.gif "Map")](./assets/map.gif)`;

  assert.equal(
    geminiMedia(markdown, inputPath),
    "=> /~gary/blog/example-post/assets/map.gif Map screenshot",
  );
});

test("uses the capsule home path for other content sections", () => {
  assert.equal(
    geminiMedia("{% image %}\ncover.png | Cover art\n{% endimage %}", "src/journal/example-post/en/index.md"),
    "=> /~gary/journal/example-post/assets/cover.png Cover art",
  );
});
