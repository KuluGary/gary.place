export const fullPageMetadata = {
  commit: {
    ref: process.env.COMMIT_REF || null,
    url: process.env.REPOSITORY_URL,
  },
  title: "gary.place",
  description:
    "A a curated and handcrafted website; a patchwork of interests ranging from technology, art, literature and entertainment.",
  url: "https://gary.place",
  feedUrl: "https://gary.place/feed.xml",
  author: {
    name: "Gary Cuétara",
    email: "webmaster@gary.place",
  },
  social: {
    bsky: "https://bsky.app/profile/gary.place",
    tumblr: "https://kulugary.tumblr.com/",
    mastodon: "https://tilde.zone/@gary",
    itch: "https://kulugary.itch.io/",
    github: "https://github.com/KuluGary",
  },
};

export const plainTextMetadata = {
  ...fullPageMetadata,
  description: "A plaintext mirror of gary.place",
  originalUrl: fullPageMetadata.url,
  originalTitle: fullPageMetadata.title,
  title: "gary.oldcities.org",
  url: "https://gary.oldcities.org",
  alternativeUrls: {},
};
