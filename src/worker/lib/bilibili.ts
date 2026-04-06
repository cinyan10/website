import { normalizePieceText, toIsoOrNull } from "../../shared/pieces"

type PieceLookup = {
  id: number
  title: string
  composer: string
}

type ParsedTitle = {
  rawTitle: string
  parsedPieceTitle: string | null
  parsedComposer: string | null
  parsedTier: number | null
}

function decodeHtmlEntity(value: string) {
  return value
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
  }

function extractMetaContent(html: string, pattern: RegExp) {
  const match = html.match(pattern)?.[1]
  return match ? decodeHtmlEntity(match) : null
}

export function parseBilibiliTitle(rawTitle: string): ParsedTitle {
  const trimmed = rawTitle.trim()
  const match = trimmed.match(/^\[(?:T|Tier)\s*([1-8])\]\s*(.+?)(?:\s*-\s*(.+))?$/i)

  if (!match) {
    return {
      rawTitle: trimmed,
      parsedPieceTitle: null,
      parsedComposer: null,
      parsedTier: null,
    }
  }

  return {
    rawTitle: trimmed,
    parsedPieceTitle: match[2]?.trim() ?? null,
    parsedComposer: match[3]?.trim() ?? null,
    parsedTier: Number(match[1]),
  }
}

function matchPiece(
  pieces: PieceLookup[],
  parsedPieceTitle: string | null,
  parsedComposer: string | null,
) {
  if (!parsedPieceTitle) {
    return null
  }

  const normalizedTitle = normalizePieceText(parsedPieceTitle)
  const normalizedComposer = normalizePieceText(parsedComposer)

  const exact = pieces.find((piece) => {
    const pieceTitle = normalizePieceText(piece.title)
    const pieceComposer = normalizePieceText(piece.composer)
    return (
      pieceTitle === normalizedTitle &&
      (!normalizedComposer || pieceComposer === normalizedComposer)
    )
  })

  if (exact) {
    return exact.id
  }

  const titleOnly = pieces.find(
    (piece) => normalizePieceText(piece.title) === normalizedTitle,
  )

  return titleOnly?.id ?? null
}

export async function parseBilibiliLink(
  bilibiliUrl: string,
  pieces: PieceLookup[],
) {
  const warnings: string[] = []

  const response = await fetch(bilibiliUrl, {
    redirect: "follow",
    headers: {
      "user-agent": "cinyan10-piano-website/1.0",
    },
  })

  if (!response.ok) {
    throw new Error(`Unable to fetch Bilibili page (${response.status})`)
  }

  const html = await response.text()
  const rawTitle =
    extractMetaContent(
      html,
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
    ) ??
    extractMetaContent(html, /<title>(.*?)<\/title>/i) ??
    ""

  const parsedTitle = parseBilibiliTitle(rawTitle)

  if (!parsedTitle.parsedPieceTitle) {
    warnings.push("Could not parse a piece title from the video title.")
  }

  if (!parsedTitle.parsedComposer) {
    warnings.push("Could not parse a composer from the video title.")
  }

  const publishedAt =
    toIsoOrNull(
      extractMetaContent(
        html,
        /<meta[^>]+itemprop=["']uploadDate["'][^>]+content=["']([^"']+)["']/i,
      ),
    ) ??
    toIsoOrNull(html.match(/"pubdate"\s*:\s*(\d{10})/)?.[1])

  if (!publishedAt) {
    warnings.push("Could not determine the published date from the Bilibili page.")
  }

  return {
    rawTitle,
    matchedPieceId: matchPiece(
      pieces,
      parsedTitle.parsedPieceTitle,
      parsedTitle.parsedComposer,
    ),
    parsedPieceTitle: parsedTitle.parsedPieceTitle,
    parsedComposer: parsedTitle.parsedComposer,
    parsedTier: parsedTitle.parsedTier,
    publishedAt,
    warnings,
  }
}
