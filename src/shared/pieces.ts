const NON_ALPHANUMERIC = /[^a-z0-9]+/g
const TIER_LABEL = /\bT([1-8])\b/i

export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(NON_ALPHANUMERIC, "-")
    .replace(/^-+|-+$/g, "")
}

export function normalizeBilibiliUrl(input: string | null | undefined) {
  if (!input) {
    return ""
  }

  const trimmed = input.trim()
  if (!trimmed) {
    return ""
  }

  try {
    const url = new URL(trimmed)
    const isBilibili =
      url.hostname === "www.bilibili.com" || url.hostname === "bilibili.com"

    if (!isBilibili) {
      return trimmed
    }

    const match = url.pathname.match(/^\/video\/(BV[0-9A-Za-z]+)\/?/u)
    if (!match) {
      return `${url.origin}${url.pathname}`
    }

    return `${url.origin}/video/${match[1]}/`
  } catch {
    return trimmed
  }
}

export function normalizePieceText(input: string | null | undefined) {
  if (!input) {
    return ""
  }

  return slugify(input)
    .replace(TIER_LABEL, "")
    .replace(/(^-|-$)/g, "")
}

export function toIsoOrNull(input: string | null | undefined) {
  if (!input) {
    return null
  }

  if (/^\d{10}$/.test(input)) {
    return new Date(Number(input) * 1000).toISOString()
  }

  if (/^\d{13}$/.test(input)) {
    return new Date(Number(input)).toISOString()
  }

  const date = new Date(input)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function formatDateInputValue(input: string | null | undefined) {
  if (!input) {
    return ""
  }

  const iso = toIsoOrNull(input)
  if (!iso) {
    return ""
  }

  return iso.slice(0, 16)
}
