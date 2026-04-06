export type AuthSession = {
  authenticated: boolean
  isAdmin: boolean
  steamId: string | null
  displayName: string | null
  avatarUrl: string | null
}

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
  referenceUrl: string | null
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
  publishedAt: string | null
  finishedAt: string
}

export type PieceInput = {
  title: string
  composer: string
  tier: number
  referenceUrl: string | null
  isActive: boolean
}

export type PieceRecord = PublicPiece & {
  createdAt: string
  updatedAt: string
}

export type PlayInput = {
  pieceId: number
  bilibiliUrl: string
  publishedAt: string | null
  finishedAt: string
}

export type PlayRecord = PublicPlay & {
  createdAt: string
  updatedAt: string
}

export type ParsePlayResult = {
  matchedPieceId: number | null
  matchedPieceTitle: string | null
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
