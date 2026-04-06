import type {
  AuthSession,
  PieceInput,
  PlayInput,
  PublicProfile,
} from "../shared/api"
import {
  createPiece,
  createPlay,
  deletePlay,
  listAdminPieces,
  listAdminPlays,
  listPublicPiecesAndProgress,
  listPublicPlays,
  parsePlayFromLink,
  updatePiece,
  updatePlay,
} from "./lib/db"
import {
  badRequest,
  forbidden,
  json,
  methodNotAllowed,
  notFound,
  serverError,
  unauthorized,
} from "./lib/http"
import {
  clearSessionCookie,
  createSessionCookie,
  readSession,
} from "./lib/session"
import {
  createSteamLoginRedirect,
  fetchSteamProfile,
  verifySteamCallback,
} from "./lib/steam"

export type Env = {
  ADMIN_STEAM_ID: string
  ASSETS: Fetcher
  DB: D1Database
  PUBLIC_ORIGIN?: string
  SESSION_SECRET: string
}

async function readJson<T>(request: Request) {
  try {
    return (await request.json()) as T
  } catch {
    throw new Error("Expected a JSON request body")
  }
}

async function requireAdmin(request: Request, env: Env) {
  const session = await readSession(request, env.SESSION_SECRET)
  if (!session) {
    return unauthorized()
  }

  if (session.steamId !== env.ADMIN_STEAM_ID) {
    return forbidden("This Steam account is not allowed to access admin routes.")
  }

  return session
}

async function getPublicProfile(env: Env): Promise<PublicProfile> {
  const profile = await fetchSteamProfile(env.ADMIN_STEAM_ID)
  return {
    steamId: profile.steamId,
    displayName: "Cinyan10",
    avatarUrl: profile.avatarUrl,
    headline: "Building a piano repertoire one tier at a time.",
    bio: "A public notebook of finished pieces, current difficulty curve, and recent uploads from Bilibili.",
  }
}

async function getAuthSession(request: Request, env: Env): Promise<AuthSession> {
  const session = await readSession(request, env.SESSION_SECRET)
  if (!session) {
    return {
      authenticated: false,
      isAdmin: false,
      steamId: null,
      displayName: null,
      avatarUrl: null,
    }
  }

  return {
    authenticated: true,
    isAdmin: session.steamId === env.ADMIN_STEAM_ID,
    steamId: session.steamId,
    displayName: session.displayName,
    avatarUrl: session.avatarUrl,
  }
}

async function handleApi(request: Request, env: Env) {
  const path = new URL(request.url).pathname

  if (path === "/api/public/profile" && request.method === "GET") {
    return json(await getPublicProfile(env))
  }

  if (path === "/api/public/pieces" && request.method === "GET") {
    return json(await listPublicPiecesAndProgress(env))
  }

  if (path === "/api/public/plays" && request.method === "GET") {
    return json(await listPublicPlays(env))
  }

  if (path === "/api/auth/session" && request.method === "GET") {
    return json(await getAuthSession(request, env))
  }

  if (path === "/api/auth/steam/start" && request.method === "GET") {
    return createSteamLoginRedirect(request, env.PUBLIC_ORIGIN)
  }

  if (path === "/api/auth/steam/callback" && request.method === "GET") {
    const steamId = await verifySteamCallback(request)
    const profile = await fetchSteamProfile(steamId)
    const setCookie = await createSessionCookie(request, env.SESSION_SECRET, {
      steamId,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
    })

    return new Response(null, {
      status: 302,
      headers: {
        location: "/admin/plays",
        "set-cookie": setCookie,
      },
    })
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    return new Response(null, {
      status: 204,
      headers: {
        "set-cookie": clearSessionCookie(request),
      },
    })
  }

  if (path === "/api/admin/pieces") {
    const admin = await requireAdmin(request, env)
    if (admin instanceof Response) {
      return admin
    }

    if (request.method === "GET") {
      return json(await listAdminPieces(env))
    }

    if (request.method === "POST") {
      const body = await readJson<PieceInput>(request)
      return json(await createPiece(env, body), { status: 201 })
    }

    return methodNotAllowed()
  }

  const pieceMatch = path.match(/^\/api\/admin\/pieces\/(\d+)$/)
  if (pieceMatch) {
    const admin = await requireAdmin(request, env)
    if (admin instanceof Response) {
      return admin
    }

    if (request.method === "PUT") {
      const body = await readJson<PieceInput>(request)
      return json(await updatePiece(env, Number(pieceMatch[1]), body))
    }

    return methodNotAllowed()
  }

  if (path === "/api/admin/plays") {
    const admin = await requireAdmin(request, env)
    if (admin instanceof Response) {
      return admin
    }

    if (request.method === "GET") {
      return json(await listAdminPlays(env))
    }

    if (request.method === "POST") {
      const body = await readJson<PlayInput>(request)
      return json(await createPlay(env, body), { status: 201 })
    }

    return methodNotAllowed()
  }

  const playMatch = path.match(/^\/api\/admin\/plays\/(\d+)$/)
  if (playMatch) {
    const admin = await requireAdmin(request, env)
    if (admin instanceof Response) {
      return admin
    }

    if (request.method === "PUT") {
      const body = await readJson<PlayInput>(request)
      return json(await updatePlay(env, Number(playMatch[1]), body))
    }

    if (request.method === "DELETE") {
      return json(await deletePlay(env, Number(playMatch[1])))
    }

    return methodNotAllowed()
  }

  if (path === "/api/admin/plays/parse") {
    const admin = await requireAdmin(request, env)
    if (admin instanceof Response) {
      return admin
    }

    if (request.method !== "POST") {
      return methodNotAllowed()
    }

    const body = await readJson<{ bilibiliUrl?: string }>(request)
    if (!body.bilibiliUrl?.trim()) {
      return badRequest("Bilibili URL is required")
    }

    return json(await parsePlayFromLink(env, body.bilibiliUrl))
  }

  return notFound()
}

export default {
  async fetch(request, env): Promise<Response> {
    try {
      if (new URL(request.url).pathname.startsWith("/api/")) {
        return await handleApi(request, env)
      }

      return env.ASSETS.fetch(request)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error"
      if (
        message.includes("required") ||
        message.includes("Expected a JSON") ||
        message.includes("does not exist") ||
        message.includes("between 1 and 8")
      ) {
        return badRequest(message)
      }

      console.error(error)
      return serverError(message)
    }
  },
} satisfies ExportedHandler<Env>
