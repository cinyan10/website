export type PublicProfile = {
  steamId: string
  displayName: string
  avatarUrl: string | null
  headline: string
  bio: string
}

export type PublicPiece = {
  id: number
  title: string
  composer: string
  tier: number
  slug: string
  notes: string | null
  isActive: boolean
  isCompleted: boolean
}

export type TierProgress = {
  tier: number
  total: number
  completed: number
}

export type PublicPlay = {
  id: number
  pieceId: number
  pieceTitle: string
  composer: string
  tier: number
  bilibiliUrl: string
  rawTitle: string
  parsedTier: number | null
  parsedPieceTitle: string | null
  parsedComposer: string | null
  publishedAt: string | null
  finishedAt: string
  notes: string | null
}

export type PieceInput = {
  title: string
  composer: string
  tier: number
  notes: string | null
  isActive: boolean
}

export type PieceRecord = PublicPiece & {
  createdAt: string
  updatedAt: string
}

export type PlayInput = {
  pieceId: number
  bilibiliUrl: string
  rawTitle: string
  parsedTier: number | null
  parsedPieceTitle: string | null
  parsedComposer: string | null
  publishedAt: string | null
  finishedAt: string
  notes: string | null
}

export type PlayRecord = PublicPlay & {
  createdAt: string
  updatedAt: string
}

export type ParsePlayResult = {
  rawTitle: string
  matchedPieceId: number | null
  parsedPieceTitle: string | null
  parsedComposer: string | null
  parsedTier: number | null
  publishedAt: string | null
  warnings: string[]
}

export type AdminPiecesResponse = {
  pieces: PieceRecord[]
}

export type AdminPlaysResponse = {
  plays: PlayRecord[]
}

export type PublicPiecesResponse = {
  pieces: PublicPiece[]
  progress: TierProgress[]
}

export type PublicPlaysResponse = {
  plays: PublicPlay[]
}

