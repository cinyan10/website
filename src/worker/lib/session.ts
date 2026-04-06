type SessionPayload = {
  steamId: string
  displayName: string
  avatarUrl: string | null
  issuedAt: string
}

const SESSION_COOKIE = "cinyan10_session"
const ONE_WEEK_SECONDS = 60 * 60 * 24 * 7

function encodeBase64Url(input: string) {
  return btoa(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

function decodeBase64Url(input: string) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized + "=".repeat((4 - (normalized.length % 4 || 4)) % 4)
  return atob(padded)
}

async function signValue(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  )
  return encodeBase64Url(String.fromCharCode(...new Uint8Array(signature)))
}

function timingSafeEqual(left: string, right: string) {
  if (left.length !== right.length) {
    return false
  }

  let result = 0
  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return result === 0
}

function parseCookie(cookieHeader: string | null, key: string) {
  if (!cookieHeader) {
    return null
  }

  const cookies = cookieHeader.split(";")
  for (const cookie of cookies) {
    const [name, ...rest] = cookie.trim().split("=")
    if (name === key) {
      return rest.join("=")
    }
  }

  return null
}

export async function createSessionCookie(
  request: Request,
  secret: string,
  payload: Omit<SessionPayload, "issuedAt">,
) {
  const fullPayload: SessionPayload = {
    ...payload,
    issuedAt: new Date().toISOString(),
  }
  const serialized = JSON.stringify(fullPayload)
  const encodedPayload = encodeBase64Url(serialized)
  const signature = await signValue(secret, encodedPayload)
  const url = new URL(request.url)
  const secure = url.protocol === "https:"

  return [
    `${SESSION_COOKIE}=${encodedPayload}.${signature}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${ONE_WEEK_SECONDS}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ")
}

export function clearSessionCookie(request: Request) {
  const url = new URL(request.url)
  const secure = url.protocol === "https:"

  return [
    `${SESSION_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    "Max-Age=0",
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ")
}

export async function readSession(
  request: Request,
  secret: string,
): Promise<SessionPayload | null> {
  const cookie = parseCookie(request.headers.get("cookie"), SESSION_COOKIE)
  if (!cookie) {
    return null
  }

  const [encodedPayload, signature] = cookie.split(".")
  if (!encodedPayload || !signature) {
    return null
  }

  const expected = await signValue(secret, encodedPayload)
  if (!timingSafeEqual(expected, signature)) {
    return null
  }

  try {
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as SessionPayload
    if (!payload.steamId) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

