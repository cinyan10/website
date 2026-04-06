const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login"

export type SteamProfile = {
  steamId: string
  displayName: string
  avatarUrl: string | null
}

function extractXmlValue(xml: string, tag: string) {
  const cdataMatch = xml.match(
    new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]><\\/${tag}>`, "i"),
  )
  if (cdataMatch?.[1]) {
    return cdataMatch[1].trim()
  }

  const plainMatch = xml.match(new RegExp(`<${tag}>(.*?)<\\/${tag}>`, "i"))
  return plainMatch?.[1]?.trim() ?? null
}

export async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
  const response = await fetch(
    `https://steamcommunity.com/profiles/${steamId}?xml=1`,
    {
      headers: {
        "user-agent": "cinyan10-piano-website/1.0",
      },
    },
  )

  if (!response.ok) {
    throw new Error(`Failed to fetch Steam profile for ${steamId}`)
  }

  const xml = await response.text()
  return {
    steamId,
    displayName: extractXmlValue(xml, "steamID") ?? "Cinyan10",
    avatarUrl: extractXmlValue(xml, "avatarFull"),
  }
}

function getPublicOrigin(request: Request, override?: string) {
  const url = new URL(request.url)
  if (override) {
    return override
  }

  if (
    (url.hostname === "127.0.0.1" || url.hostname === "localhost") &&
    url.port === "8787"
  ) {
    return `${url.protocol}//${url.hostname}:5173`
  }

  return url.origin
}

export function createSteamLoginRedirect(request: Request, publicOrigin?: string) {
  const origin = getPublicOrigin(request, publicOrigin)
  const returnTo = `${origin}/api/auth/steam/callback`
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": origin,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
  })

  return Response.redirect(`${STEAM_OPENID_ENDPOINT}?${params.toString()}`, 302)
}

export async function verifySteamCallback(request: Request) {
  const url = new URL(request.url)
  const params = new URLSearchParams(url.search)

  if (params.get("openid.mode") !== "id_res") {
    throw new Error("Invalid Steam OpenID response")
  }

  const verification = new URLSearchParams()
  for (const [key, value] of params.entries()) {
    if (key.startsWith("openid.")) {
      verification.set(key, value)
    }
  }
  verification.set("openid.mode", "check_authentication")

  const response = await fetch(STEAM_OPENID_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: verification.toString(),
  })

  const body = await response.text()
  if (!body.includes("is_valid:true")) {
    throw new Error("Steam OpenID verification failed")
  }

  const claimedId = params.get("openid.claimed_id") ?? ""
  const steamId = claimedId.match(/\/id\/(\d{17})$/)?.[1]
  if (!steamId) {
    throw new Error("Steam OpenID payload missing steamid")
  }

  return steamId
}
