const MEDIA_BLOCK_RE = /\{%-?\s*(image|gallery|audio)\b[^%]*?%}([\s\S]*?)\{%-?\s*end\1\s*-?%}/gi;

export function geminiMedia(markdown = "", inputPath = "") {
  const assetBase = getAssetBase(inputPath);

  return transformOutsideCodeBlocks(String(markdown), (text) =>
    text
      .replace(MEDIA_BLOCK_RE, (block, type, content) => {
        const links = content
          .split(/\r?\n/)
          .map((line) => mediaBlockLink(type.toLowerCase(), line, assetBase))
          .filter(Boolean);

        return links.join("\n");
      })
      .replace(
        /\[\s*!\[([^\]]*)\]\(([^)\s]+?)(?:\s+["'][^)]*["'])?\)\s*\]\(([^)\s]+)(?:\s+["'][^)]*["'])?\)/g,
        (_, alt, _imageUrl, linkUrl) => geminiLink(resolveAssetUrl(linkUrl, assetBase), alt || "View image"),
      )
      .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^)]*["'])?\)/g, (image, alt, source) =>
        /^(?:\.\/)?assets\//.test(source)
          ? geminiLink(resolveAssetUrl(source, assetBase), alt || "View image")
          : image,
      )
      .replace(/<iframe\b([^>]*)>([\s\S]*?)<\/iframe\s*>/gi, (_, attributes) => {
        const source = getAttribute(attributes, "src");
        if (!source) return "";

        const title = getAttribute(attributes, "title");
        const url = youtubeWatchUrl(source);
        const label = title && title.toLowerCase() !== "youtube video player"
          ? title
          : url.includes("youtube.com/watch")
            ? "Watch on YouTube"
            : "Open embedded content";

        return geminiLink(url, label);
      })
      .replace(/<figure\b[^>]*>([\s\S]*?)<\/figure\s*>/gi, (figure, content) => {
        if (!/<audio\b/i.test(content)) return figure;

        const source = getMediaElementSource(content, "audio");
        if (!source) return "";

        const caption = content.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption\s*>/i)?.[1];
        const label = caption ? stripTags(caption) : "Listen to audio";

        return geminiLink(resolveAssetUrl(source, assetBase), label);
      })
      .replace(/<(audio|video)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi, (_, type, attributes, content) => {
        const source = getAttribute(attributes, "src") || getMediaElementSource(content, type);
        if (!source) return "";

        return geminiLink(resolveAssetUrl(source, assetBase), type.toLowerCase() === "audio" ? "Listen to audio" : "Watch video");
      })
      .replace(/<img\b([^>]*)\/?>/gi, (_, attributes) => {
        const source = getAttribute(attributes, "src");
        if (!source) return "";

        return geminiLink(resolveAssetUrl(source, assetBase), getAttribute(attributes, "alt") || "View image");
      })
      .replace(/<p\b([^>]*)>([\s\S]*?)<\/p\s*>/gi, (paragraph, attributes, content) => {
        if (!/\bclass\s*=\s*["'][^"']*\bcodepen\b/i.test(attributes)) return paragraph;

        const href = content.match(/<a\b([^>]*)>/i)?.[1];
        const url = href && getAttribute(href, "href");
        return url ? geminiLink(url, "View on CodePen") : stripTags(content);
      })
      .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote\s*>/gi, (_, content) => {
        const text = stripTags(convertAnchorsToMarkdown(content));
        return text ? `> ${text}` : "";
      })
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_, attributes, content) => {
        const url = getAttribute(attributes, "href");
        const label = stripTags(content);
        return url ? `[${label || url}](${url})` : label;
      })
      .replace(/<\/?[a-z][\w:-]*(?:\s[^<>]*?)?\s*\/?>/gi, "")
      .replace(/&mdash;/gi, "—")
      .replace(/&ndash;/gi, "–")
      .replace(/&nbsp;/gi, " "),
  );
}

function mediaBlockLink(type, line, assetBase) {
  const [filename = "", alt = "", caption = ""] = line.split("|").map((part) => part.trim());
  if (!filename) return "";

  const url = resolveAssetUrl(filename, assetBase);
  if (type === "audio") {
    return geminiLink(url, alt || "Listen to audio");
  }

  return geminiLink(url, alt || caption || filename);
}

function getAssetBase(inputPath) {
  const segments = String(inputPath).replace(/\\/g, "/").split("/");
  const sourceIndex = segments.lastIndexOf("src");
  const section = segments[sourceIndex + 1];
  const slug = segments[sourceIndex + 2];

  if (sourceIndex === -1 || !section || !slug) return "";
  return `/~gary/${encodeURIComponent(section)}/${encodeURIComponent(slug)}/assets/`;
}

function resolveAssetUrl(source, assetBase) {
  const decoded = decodeHtmlEntities(source.trim());
  if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(decoded)) return decoded;

  const relativeAsset = decoded.replace(/^(?:\.\/)?assets\//, "");
  if (relativeAsset !== decoded || assetBase) {
    if (!assetBase) {
      throw new Error(`Cannot resolve Gemini media URL "${source}" without a source post path.`);
    }

    return assetBase + relativeAsset.split("/").map(encodeURIComponent).join("/");
  }

  return decoded;
}

function getMediaElementSource(content, tagName) {
  const element = content.match(new RegExp(`<${tagName}\\b([^>]*)>`, "i"));
  const directSource = element && getAttribute(element[1], "src");
  if (directSource) return directSource;

  const sourceElement = content.match(/<source\b([^>]*)\/?>/i);
  return sourceElement ? getAttribute(sourceElement[1], "src") : "";
}

function getAttribute(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return decodeHtmlEntities(match ? match[1] ?? match[2] ?? match[3] : "");
}

function youtubeWatchUrl(source) {
  const match = source.match(/^https:\/\/(?:www\.)?youtube\.com\/embed\/([^/?#]+)(?:\?([^#]*))?/i);
  if (!match) return source;

  const params = new URLSearchParams(match[2] || "");
  const query = new URLSearchParams({ v: match[1] });
  const start = params.get("start");
  if (start) query.set("t", `${start}s`);

  return `https://www.youtube.com/watch?${query.toString()}`;
}

function geminiLink(url, label) {
  const cleanLabel = String(label).replace(/[\r\n]+/g, " ").trim();
  return `=> ${url}${cleanLabel ? ` ${cleanLabel}` : ""}`;
}

function stripTags(text) {
  return decodeHtmlEntities(text.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function convertAnchorsToMarkdown(html) {
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_, attributes, content) => {
    const url = getAttribute(attributes, "href");
    const label = stripTags(content);
    return url ? `[${label || url}](${url})` : label;
  });
}

function decodeHtmlEntities(text) {
  return String(text)
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function transformOutsideCodeBlocks(markdown, transform) {
  const lines = markdown.split(/\r?\n/);
  const output = [];
  let outside = [];
  let code = [];
  let inCodeBlock = false;

  const flushOutside = () => {
    if (!outside.length) return;
    output.push(transform(outside.join("\n")));
    outside = [];
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (inCodeBlock) {
        code.push(line);
        output.push(code.join("\n"));
        code = [];
        inCodeBlock = false;
      } else {
        flushOutside();
        code.push(line);
        inCodeBlock = true;
      }
    } else if (inCodeBlock) {
      code.push(line);
    } else {
      outside.push(line);
    }
  }

  if (inCodeBlock) output.push(code.join("\n"));
  else flushOutside();

  return output.join("\n");
}
