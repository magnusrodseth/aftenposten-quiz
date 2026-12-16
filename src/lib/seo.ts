export const site = {
  name: "Aftenposten Quiz",
  title: "Aftenposten Quiz – poengdagbok",
  description: "Logg dagens poeng i Aftenposten Quiz og se snitt, rekker og statistikk.",
  url: "https://aftenposten-quiz.magnusrodseth.com",
  locale: "nb_NO",
  themeColor: "#ffffff",
} as const

/** Per-route head. Every page is private, so every page is noindex. */
export function pageHead({
  title,
  description = site.description,
  path = "/",
}: {
  title?: string
  description?: string
  path?: string
}) {
  const fullTitle = title ? `${title} · ${site.name}` : site.title
  const url = `${site.url}${path}`
  const image = `${site.url}/og.png`
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: site.name },
      { property: "og:locale", content: site.locale },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:image", content: image },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Aftenposten Quiz: fjorten spørsmål, hver dag." },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
    ],
    links: [{ rel: "canonical", href: url }],
  }
}
