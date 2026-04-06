import type {
  ParsePlayResult,
  PieceInput,
  PieceRecord,
  PlayInput,
  PlayRecord,
  PublicPiece,
  PublicPlay,
  TierProgress,
} from "../../shared/api"
import { normalizePieceText, slugify } from "../../shared/pieces"
import { parseBilibiliLink } from "./bilibili"

type Env = {
  DB: D1Database
}

type PieceRow = {
  id: number
  title: string
  composer: string
  tier: number
  slug: string
  notes: string | null
  is_active: number
  created_at: string
  updated_at: string
}

type PlayRow = {
  id: number
  piece_id: number
  piece_title: string
  composer: string
  tier: number
  bilibili_url: string
  raw_title: string
  parsed_tier: number | null
  parsed_piece_title: string | null
  parsed_composer: string | null
  published_at: string | null
  finished_at: string
  notes: string | null
  created_at: string
  updated_at: string
}

function mapPieceRow(row: PieceRow): PieceRecord {
  return {
    id: row.id,
    title: row.title,
    composer: row.composer,
    tier: row.tier,
    slug: row.slug,
    notes: row.notes,
    isActive: Boolean(row.is_active),
    isCompleted: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapPublicPlayRow(row: PlayRow): PlayRecord {
  return {
    id: row.id,
    pieceId: row.piece_id,
    pieceTitle: row.piece_title,
    composer: row.composer,
    tier: row.tier,
    bilibiliUrl: row.bilibili_url,
    rawTitle: row.raw_title,
    parsedTier: row.parsed_tier,
    parsedPieceTitle: row.parsed_piece_title,
    parsedComposer: row.parsed_composer,
    publishedAt: row.published_at,
    finishedAt: row.finished_at,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function ensurePieceInput(input: PieceInput) {
  if (!input.title.trim()) {
    throw new Error("Piece title is required")
  }
  if (!input.composer.trim()) {
    throw new Error("Composer is required")
  }
  if (!Number.isInteger(input.tier) || input.tier < 1 || input.tier > 8) {
    throw new Error("Tier must be between 1 and 8")
  }
}

function ensurePlayInput(input: PlayInput) {
  if (!Number.isInteger(input.pieceId)) {
    throw new Error("An existing piece must be selected")
  }
  if (!input.bilibiliUrl.trim()) {
    throw new Error("Bilibili URL is required")
  }
  if (!input.finishedAt.trim()) {
    throw new Error("Finished date is required")
  }
}

export async function listPublicPiecesAndProgress(env: Env): Promise<{
  pieces: PublicPiece[]
  progress: TierProgress[]
}> {
  const piecesResult = await env.DB.prepare(
    `
      SELECT
        p.id,
        p.title,
        p.composer,
        p.tier,
        p.slug,
        p.notes,
        p.is_active,
        EXISTS(SELECT 1 FROM plays pl WHERE pl.piece_id = p.id) AS is_completed
      FROM pieces p
      WHERE p.is_active = 1
      ORDER BY p.tier ASC, p.title COLLATE NOCASE ASC
    `,
  ).all<PieceRow & { is_completed: number }>()

  const progressResult = await env.DB.prepare(
    `
      SELECT
        p.tier AS tier,
        COUNT(*) AS total,
        COUNT(DISTINCT pl.piece_id) AS completed
      FROM pieces p
      LEFT JOIN plays pl ON pl.piece_id = p.id
      WHERE p.is_active = 1
      GROUP BY p.tier
      ORDER BY p.tier ASC
    `,
  ).all<{ tier: number; total: number; completed: number }>()

  return {
    pieces:
      piecesResult.results?.map((row) => ({
        id: row.id,
        title: row.title,
        composer: row.composer,
        tier: row.tier,
        slug: row.slug,
        notes: row.notes,
        isActive: Boolean(row.is_active),
        isCompleted: Boolean(row.is_completed),
      })) ?? [],
    progress:
      progressResult.results?.map((row) => ({
        tier: row.tier,
        total: Number(row.total),
        completed: Number(row.completed),
      })) ?? [],
  }
}

export async function listPublicPlays(env: Env) {
  const result = await env.DB.prepare(
    `
      SELECT
        pl.id,
        pl.piece_id,
        p.title AS piece_title,
        p.composer,
        p.tier,
        pl.bilibili_url,
        pl.raw_title,
        pl.parsed_tier,
        pl.parsed_piece_title,
        pl.parsed_composer,
        pl.published_at,
        pl.finished_at,
        pl.notes,
        pl.created_at,
        pl.updated_at
      FROM plays pl
      INNER JOIN pieces p ON p.id = pl.piece_id
      ORDER BY pl.finished_at DESC
      LIMIT 8
    `,
  ).all<PlayRow>()

  return {
    plays: result.results?.map(mapPublicPlayRow) ?? [],
  }
}

export async function listAdminPieces(env: Env) {
  const result = await env.DB.prepare(
    `
      SELECT id, title, composer, tier, slug, notes, is_active, created_at, updated_at
      FROM pieces
      ORDER BY tier ASC, title COLLATE NOCASE ASC
    `,
  ).all<PieceRow>()

  return {
    pieces: result.results?.map(mapPieceRow) ?? [],
  }
}

export async function createPiece(env: Env, input: PieceInput) {
  ensurePieceInput(input)
  const slug = slugify(`${input.title}-${input.composer}`)

  await env.DB.prepare(
    `
      INSERT INTO pieces (title, composer, tier, slug, notes, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `,
  )
    .bind(
      input.title.trim(),
      input.composer.trim(),
      input.tier,
      slug,
      input.notes?.trim() || null,
      input.isActive ? 1 : 0,
    )
    .run()

  return listAdminPieces(env)
}

export async function updatePiece(env: Env, id: number, input: PieceInput) {
  ensurePieceInput(input)
  const slug = slugify(`${input.title}-${input.composer}`)

  await env.DB.prepare(
    `
      UPDATE pieces
      SET
        title = ?,
        composer = ?,
        tier = ?,
        slug = ?,
        notes = ?,
        is_active = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `,
  )
    .bind(
      input.title.trim(),
      input.composer.trim(),
      input.tier,
      slug,
      input.notes?.trim() || null,
      input.isActive ? 1 : 0,
      id,
    )
    .run()

  return listAdminPieces(env)
}

export async function listAdminPlays(env: Env) {
  const result = await env.DB.prepare(
    `
      SELECT
        pl.id,
        pl.piece_id,
        p.title AS piece_title,
        p.composer,
        p.tier,
        pl.bilibili_url,
        pl.raw_title,
        pl.parsed_tier,
        pl.parsed_piece_title,
        pl.parsed_composer,
        pl.published_at,
        pl.finished_at,
        pl.notes,
        pl.created_at,
        pl.updated_at
      FROM plays pl
      INNER JOIN pieces p ON p.id = pl.piece_id
      ORDER BY pl.finished_at DESC
    `,
  ).all<PlayRow>()

  return {
    plays: result.results?.map(mapPublicPlayRow) ?? [],
  }
}

async function ensurePieceExists(env: Env, pieceId: number) {
  const result = await env.DB.prepare(
    `SELECT id FROM pieces WHERE id = ? LIMIT 1`,
  )
    .bind(pieceId)
    .first<{ id: number }>()

  if (!result) {
    throw new Error("Selected piece does not exist")
  }
}

export async function createPlay(env: Env, input: PlayInput) {
  ensurePlayInput(input)
  await ensurePieceExists(env, input.pieceId)

  await env.DB.prepare(
    `
      INSERT INTO plays (
        piece_id,
        bilibili_url,
        raw_title,
        parsed_tier,
        parsed_piece_title,
        parsed_composer,
        published_at,
        finished_at,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
  )
    .bind(
      input.pieceId,
      input.bilibiliUrl.trim(),
      input.rawTitle.trim(),
      input.parsedTier,
      input.parsedPieceTitle?.trim() || null,
      input.parsedComposer?.trim() || null,
      input.publishedAt,
      input.finishedAt,
      input.notes?.trim() || null,
    )
    .run()

  return listAdminPlays(env)
}

export async function updatePlay(env: Env, id: number, input: PlayInput) {
  ensurePlayInput(input)
  await ensurePieceExists(env, input.pieceId)

  await env.DB.prepare(
    `
      UPDATE plays
      SET
        piece_id = ?,
        bilibili_url = ?,
        raw_title = ?,
        parsed_tier = ?,
        parsed_piece_title = ?,
        parsed_composer = ?,
        published_at = ?,
        finished_at = ?,
        notes = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?
    `,
  )
    .bind(
      input.pieceId,
      input.bilibiliUrl.trim(),
      input.rawTitle.trim(),
      input.parsedTier,
      input.parsedPieceTitle?.trim() || null,
      input.parsedComposer?.trim() || null,
      input.publishedAt,
      input.finishedAt,
      input.notes?.trim() || null,
      id,
    )
    .run()

  return listAdminPlays(env)
}

export async function parsePlayFromLink(
  env: Env,
  bilibiliUrl: string,
): Promise<ParsePlayResult> {
  const pieces = await env.DB.prepare(
    `SELECT id, title, composer FROM pieces ORDER BY title COLLATE NOCASE ASC`,
  ).all<{ id: number; title: string; composer: string }>()

  return parseBilibiliLink(bilibiliUrl, pieces.results ?? [])
}

export function findPieceByMetadata(
  pieces: PieceRecord[],
  pieceTitle: string | null,
  composer: string | null,
) {
  const normalizedTitle = normalizePieceText(pieceTitle)
  const normalizedComposer = normalizePieceText(composer)

  return (
    pieces.find((piece) => {
      return (
        normalizePieceText(piece.title) === normalizedTitle &&
        (!normalizedComposer ||
          normalizePieceText(piece.composer) === normalizedComposer)
      )
    }) ?? null
  )
}
