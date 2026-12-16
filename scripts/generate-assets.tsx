/**
 * Renders the favicon set, PWA icons and the Open Graph image into public/.
 * Run with `bun scripts/generate-assets.tsx` after changing the mark or the copy.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import satori from "satori"
import { Resvg } from "@resvg/resvg-js"

const INK = "#000724"
const SOFT = "#4d5166"
const LINE = "rgba(0,7,36,0.12)"
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const out = (name: string) => path.join(root, "public", name)

const markPath = fs
  .readFileSync(path.join(root, "src/assets/aftenposten-mark.svg"), "utf8")
  .match(/ d="([^"]+)"/)![1]
const wordmark = fs.readFileSync(path.join(root, "src/assets/aftenposten-wordmark.svg"), "utf8")

/** The A mark centred on a square, `scale` of the side tall. */
function iconSvg(size: number, scale: number, background: string | null, radius = 0) {
  const glyphH = 32 // the A spans roughly y 3.5..35.5 in a 41-unit box
  const k = (size * scale) / glyphH
  const w = 29 * k
  const x = (size - w) / 2 - 0.3 * k
  const y = (size - glyphH * k) / 2 - 3.6 * k
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${background}"/>`
    : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg}<g transform="translate(${x} ${y}) scale(${k})"><path fill-rule="evenodd" d="${markPath}" fill="${INK}"/></g></svg>`
}

function png(svg: string, width: number) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng()
}

/** ICO with embedded PNGs (supported by every current browser). */
function ico(images: Array<{ size: number; data: Buffer }>) {
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((img, i) => {
    const e = 6 + i * 16
    header.writeUInt8(img.size >= 256 ? 0 : img.size, e)
    header.writeUInt8(img.size >= 256 ? 0 : img.size, e + 1)
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(img.data.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += img.data.length
  })
  return Buffer.concat([header, ...images.map((i) => i.data)])
}

async function googleFont(family: string, weight: number) {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`,
  ).then((r) => r.text())
  const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1]
  if (!url) throw new Error(`Font not found: ${family} ${weight}`)
  return fetch(url).then((r) => r.arrayBuffer())
}

async function ogImage() {
  const [serif, sans, sansBold] = await Promise.all([
    googleFont("Newsreader", 500),
    googleFont("Schibsted Grotesk", 400),
    googleFont("Schibsted Grotesk", 600),
  ])
  const wordmarkData = `data:image/svg+xml;base64,${Buffer.from(
    wordmark.replace(/currentColor/g, INK),
  ).toString("base64")}`
  const bars = [9, 11, 8, 12, 10, 13, 11, 12, 14, 12, 10, 13, 12, 11]
  const svg = await satori(
    <div
      style={{
        width: 1200,
        height: 630,
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        padding: "56px 72px 64px",
        fontFamily: "Schibsted Grotesk",
        color: INK,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: 1056,
          paddingBottom: 28,
          borderBottom: `2px solid ${LINE}`,
        }}
      >
        <img src={wordmarkData} width={292} height={82} />
        <div style={{ display: "flex", fontSize: 24, fontWeight: 600 }}>
          Quiz
          <span style={{ color: SOFT, fontWeight: 400, marginLeft: 14, paddingLeft: 14, borderLeft: `2px solid ${LINE}` }}>
            Poengdagbok
          </span>
        </div>
      </div>
      <div style={{ display: "flex", width: 1056, height: 370, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 640 }}>
          <div style={{ display: "flex", fontFamily: "Newsreader", fontSize: 76, lineHeight: 1.05, letterSpacing: "-0.02em" }}>
            Fjorten spørsmål. Hver dag.
          </div>
          <div style={{ display: "flex", marginTop: 22, fontSize: 28, color: SOFT }}>
            Dagens poeng, rekker og statistikk.
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 210 }}>
          {bars.map((b, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                width: 18,
                height: (b / 14) * 210,
                background: i === bars.length - 6 ? INK : "#b2b5bd",
                borderRadius: "4px 4px 0 0",
              }}
            />
          ))}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Newsreader", data: serif, weight: 500, style: "normal" },
        { name: "Schibsted Grotesk", data: sans, weight: 400, style: "normal" },
        { name: "Schibsted Grotesk", data: sansBold, weight: 600, style: "normal" },
      ],
    },
  )
  fs.writeFileSync(out("og.png"), png(svg, 1200))
}

fs.writeFileSync(out("favicon.svg"), iconSvg(64, 0.86, null))
fs.writeFileSync(out("favicon-96x96.png"), png(iconSvg(96, 0.8, "#ffffff", 20), 96))
fs.writeFileSync(
  out("favicon.ico"),
  ico([16, 32, 48].map((size) => ({ size, data: png(iconSvg(size, 0.92, "#ffffff", size / 6), size) }))),
)
fs.writeFileSync(out("apple-touch-icon.png"), png(iconSvg(180, 0.62, "#ffffff"), 180))
fs.writeFileSync(out("icon-192.png"), png(iconSvg(192, 0.62, "#ffffff"), 192))
fs.writeFileSync(out("icon-512.png"), png(iconSvg(512, 0.62, "#ffffff"), 512))
fs.writeFileSync(out("icon-maskable-512.png"), png(iconSvg(512, 0.5, "#ffffff"), 512))
await ogImage()
console.log("Assets written to public/")
