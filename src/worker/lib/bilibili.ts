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

const TITLE_SUFFIX_PATTERNS = [
  /[_\s-]*哔哩哔哩[_\s-]*bilibili.*$/iu,
  /[_\s-]*bilibili.*$/iu,
  /\s*\|.*$/u,
] as const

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

function cleanupVideoTitle(input: string) {
  let cleaned = input.trim()

  for (const pattern of TITLE_SUFFIX_PATTERNS) {
    cleaned = cleaned.replace(pattern, "")
  }

  return cleaned.trim()
}

function relaxPieceTitle(input: string) {
  return normalizePieceText(input)
    .replace(/-major\b/gu, "")
    .replace(/-minor\b/gu, "")
    .replace(/-movement\b/gu, "")
    .replace(/-mvt\b/gu, "")
    .replace(/--+/gu, "-")
    .replace(/(^-|-$)/gu, "")
}

export function parseBilibiliTitle(rawTitle: string): ParsedTitle {
  const cleaned = cleanupVideoTitle(rawTitle)
  const match = cleaned.match(/^\[(?:T|Tier)\s*([1-8])\]\s*(.+?)(?:\s*-\s*(.+))?$/iu)

  if (!match) {
    return {
      rawTitle: cleaned,
      parsedPieceTitle: null,
      parsedComposer: null,
      parsedTier: null,
    }
  }

  return {
    rawTitle: cleaned,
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
  const relaxedTitle = relaxPieceTitle(parsedPieceTitle)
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

  const relaxed = pieces.find((piece) => {
    const pieceTitle = relaxPieceTitle(piece.title)
    if (pieceTitle === relaxedTitle) {
      return true
    }

    return pieceTitle.includes(relaxedTitle) || relaxedTitle.includes(pieceTitle)
  })

  return relaxed?.id ?? null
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
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/iu,
    ) ??
    extractMetaContent(html, /<title>(.*?)<\/title>/iu) ??
    ""

  const parsedTitle = parseBilibiliTitle(rawTitle)
  const matchedPieceId = matchPiece(
    pieces,
    parsedTitle.parsedPieceTitle,
    parsedTitle.parsedComposer,
  )

  if (!parsedTitle.parsedPieceTitle) {
    warnings.push("Could not detect a piece title from the video title.")
  }

  if (matchedPieceId === null) {
    warnings.push("No existing piece matched the parsed title automatically.")
  }

  const publishedAt =
    toIsoOrNull(
      extractMetaContent(
        html,
        /<meta[^>]+itemprop=["']uploadDate["'][^>]+content=["']([^"']+)["']/iu,
      ),
    ) ??
    toIsoOrNull(html.match(/"pubdate"\s*:\s*(\d{10})/u)?.[1])

  if (!publishedAt) {
    warnings.push("Could not determine the published date from the Bilibili page.")
  }

  return {
    rawTitle: parsedTitle.rawTitle,
    matchedPieceId,
    parsedPieceTitle: parsedTitle.parsedPieceTitle,
    parsedComposer: parsedTitle.parsedComposer,
    parsedTier: parsedTitle.parsedTier,
    publishedAt,
    warnings,
  }
}
