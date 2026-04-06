import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  type SelectHTMLAttributes,
  useEffect,
  useMemo,
  useState,
} from "react"
import type {
  AdminPiecesResponse,
  AdminPlaysResponse,
  AuthSession,
  ParsePlayResult,
  PieceInput,
  PieceRecord,
  PlayInput,
  PlayRecord,
  PublicPiecesResponse,
  PublicPlaysResponse,
  PublicProfile,
  TierProgress,
} from "@shared/api"
import { normalizeBilibiliUrl } from "@shared/pieces"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  apiRequest,
  formatDate,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "@/lib/utils"

type AdminState = "loading" | "signed_out" | "forbidden" | "ready"
type AdminSection = "pieces" | "plays"
type SortDirection = "asc" | "desc"
type RecentSortKey = "tier" | "pieceTitle" | "composer" | "finishedAt"
type PieceSortKey = "tier" | "title" | "composer" | "status"
type HomeEditor =
  | {
      mode: "create" | "edit"
      kind: "piece"
      id: number | null
      form: PieceInput
    }
  | {
      mode: "create" | "edit"
      kind: "play"
      id: number | null
      form: PlayInput
    }

const TIER_COLORS = {
  1: "#47AA67",
  2: "#3B876D",
  3: "#F39C12",
  4: "#FD7E15",
  5: "#E84C3D",
  6: "#A62010",
  7: "#8B1099",
  8: "#B83280",
} as const

const EMPTY_PIECE_FORM: PieceInput = {
  title: "",
  composer: "",
  tier: 1,
  referenceUrl: null,
  isActive: true,
}

const EMPTY_PLAY_FORM: PlayInput = {
  pieceId: 0,
  bilibiliUrl: "",
  publishedAt: null,
  finishedAt: new Date().toISOString(),
}

function TierBadge({ tier }: { tier: number }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white shadow-sm"
      style={{
        backgroundColor: TIER_COLORS[tier as keyof typeof TIER_COLORS],
      }}
    >
      T{tier}
    </span>
  )
}

function CompletionBadge({ isCompleted }: { isCompleted: boolean }) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] shadow-sm",
        isCompleted
          ? "bg-[#47AA67]/14 text-[#2f7d4a]"
          : "bg-[#E84C3D]/14 text-[#b4372b]",
      ].join(" ")}
    >
      {isCompleted ? "Finished" : "Unfinished"}
    </span>
  )
}

function SortHeader({
  label,
  active,
  direction,
  onClick,
}: {
  label: string
  active: boolean
  direction: SortDirection
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={[
        "inline-flex items-center gap-1 font-semibold transition-colors",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      ].join(" ")}
      onClick={onClick}
    >
      <span>{label}</span>
      {active ? (
        <span aria-hidden="true" className="text-xs">
          {direction === "asc" ? "↑" : "↓"}
        </span>
      ) : null}
    </button>
  )
}

function BrandName({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  return <span className={className}>{value}</span>
}

function AppHeader({
  profile,
  showAdmin,
}: {
  profile: PublicProfile | null
  showAdmin: boolean
}) {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
      <div />

      <nav className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <a href="/">Home</a>
        </Button>
        {showAdmin ? (
          <Button asChild variant="outline" size="sm">
            <a href="/admin/plays">Admin</a>
          </Button>
        ) : null}
      </nav>
    </header>
  )
}

function ProgressBars({ progress }: { progress: TierProgress[] }) {
  return (
    <div className="grid gap-3">
      {progress.map((item) => {
        const percent =
          item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100)

        return (
          <div
            key={item.tier}
            className="grid items-center gap-3 sm:grid-cols-[48px_minmax(0,1fr)_104px]"
          >
            <span className="text-sm font-semibold text-muted-foreground">
              T{item.tier}
            </span>
            <div className="overflow-hidden rounded-full bg-muted">
              <div
                className="h-4 rounded-full transition-[width] duration-500"
                style={{
                  width: `${percent}%`,
                  backgroundColor: TIER_COLORS[item.tier as keyof typeof TIER_COLORS],
                }}
              />
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground sm:justify-end sm:gap-3">
              <span>
                {item.completed}/{item.total}
              </span>
              <span>{percent}%</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function HomeEditModal({
  editor,
  pieces,
  plays,
  busy,
  parseBusy,
  parseWarnings,
  error,
  onClose,
  onPieceChange,
  onPlayChange,
  onAutoParsePlay,
  onDeletePlay,
  onSubmit,
}: {
  editor: HomeEditor | null
  pieces: PieceRecord[]
  plays: PlayRecord[]
  busy: boolean
  parseBusy: boolean
  parseWarnings: string[]
  error: string | null
  onClose: () => void
  onPieceChange: (updater: (current: PieceInput) => PieceInput) => void
  onPlayChange: (updater: (current: PlayInput) => PlayInput) => void
  onAutoParsePlay: (url: string) => Promise<void>
  onDeletePlay: () => Promise<void>
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
}) {
  if (!editor) {
    return null
  }

  const duplicatePiecePlay =
    editor.kind === "play" && editor.mode === "create" && editor.form.pieceId > 0
      ? plays.find((play) => play.pieceId === editor.form.pieceId) ?? null
      : null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(24,18,12,0.38)] px-6 py-10">
      <Card className="max-h-[calc(100vh-5rem)] w-full max-w-2xl overflow-y-auto">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-3xl">
              {editor.mode === "create"
                ? editor.kind === "piece"
                  ? "Add piece"
                  : "Add play"
                : editor.kind === "piece"
                  ? "Edit piece"
                  : "Edit play"}
            </CardTitle>
            <CardDescription>
              {editor.kind === "piece"
                ? editor.mode === "create"
                  ? "Create a new catalog entry directly from the homepage."
                  : "Update the catalog entry directly from the homepage."
                : editor.mode === "create"
                  ? "Save a new performance directly from the homepage."
                  : "Update the saved performance without leaving the homepage."}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4">
          {error ? (
            <div className="rounded-[1.25rem] border border-accent/20 bg-[rgba(179,110,47,0.08)] p-4 text-sm text-accent-strong">
              {error}
            </div>
          ) : null}

          {editor.kind === "piece" ? (
            <form className="grid gap-4" onSubmit={onSubmit}>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="Title">
                  <Input
                    value={editor.form.title}
                    onChange={(event) =>
                      onPieceChange((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                  />
                </FormField>
                <FormField label="Composer">
                  <Input
                    value={editor.form.composer}
                    onChange={(event) =>
                      onPieceChange((current) => ({
                        ...current,
                        composer: event.target.value,
                      }))
                    }
                  />
                </FormField>
              </div>

              <div className="grid gap-4 md:grid-cols-[160px_minmax(0,1fr)]">
                <FormField label="Tier">
                  <NativeSelect
                    value={editor.form.tier}
                    onChange={(event) =>
                      onPieceChange((current) => ({
                        ...current,
                        tier: Number(event.target.value),
                      }))
                    }
                  >
                    {Array.from({ length: 8 }, (_, index) => index + 1).map((tier) => (
                      <option key={tier} value={tier}>
                        T{tier}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>

                <FormField label="Piece link (optional)">
                  <Input
                    value={editor.form.referenceUrl ?? ""}
                    placeholder="https://..."
                    onChange={(event) =>
                      onPieceChange((current) => ({
                        ...current,
                        referenceUrl: event.target.value || null,
                      }))
                    }
                  />
                </FormField>
              </div>

              <label className="flex items-center gap-3 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={editor.form.isActive}
                  onChange={(event) =>
                    onPieceChange((current) => ({
                      ...current,
                      isActive: event.target.checked,
                    }))
                  }
                />
                Show this piece on the public site
              </label>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Saving..."
                    : editor.mode === "create"
                      ? "Create piece"
                      : "Update piece"}
                </Button>
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <form className="grid gap-4" onSubmit={onSubmit}>
              <FormField label="Video URL">
                <Input
                  value={editor.form.bilibiliUrl}
                  onChange={(event) =>
                    onPlayChange((current) => ({
                      ...current,
                        bilibiliUrl: event.target.value,
                      }))
                    }
                  onPaste={(event) => {
                    const pasted = event.clipboardData.getData("text")
                    const normalized = normalizeBilibiliUrl(pasted)
                    onPlayChange((current) => ({
                      ...current,
                      bilibiliUrl: normalized,
                    }))
                    if (editor.mode === "create" && pasted.trim()) {
                      void onAutoParsePlay(normalized)
                    }
                  }}
                  onBlur={(event) =>
                    (() => {
                      const normalized = normalizeBilibiliUrl(event.target.value)
                      onPlayChange((current) => ({
                        ...current,
                        bilibiliUrl: normalized,
                      }))
                      if (editor.mode === "create" && normalized.trim()) {
                        void onAutoParsePlay(normalized)
                      }
                    })()
                  }
                />
              </FormField>

              {editor.mode === "create" ? (
                <p className="text-sm text-muted-foreground">
                  Paste a Bilibili link to auto-match the piece and fill the finish
                  date.
                </p>
              ) : null}

              {parseBusy ? (
                <p className="text-sm text-muted-foreground">Parsing link...</p>
              ) : null}

              {parseWarnings.length > 0 ? (
                <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4 text-sm text-muted-foreground">
                  <p className="mb-2 font-semibold text-foreground">Parse warnings</p>
                  <ul className="grid gap-1">
                    {parseWarnings.map((warning) => (
                      <li key={warning}>• {warning}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {duplicatePiecePlay ? (
                <div className="rounded-[1.25rem] border border-amber-300/60 bg-amber-50/80 p-4 text-sm text-amber-900">
                  This piece already has a saved play from{" "}
                  {formatDate(duplicatePiecePlay.finishedAt)}. You can still add another
                  play, but it will not increase completions again.
                </div>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="Selected piece">
                  <NativeSelect
                    value={editor.form.pieceId}
                    onChange={(event) =>
                      onPlayChange((current) => ({
                        ...current,
                        pieceId: Number(event.target.value),
                      }))
                    }
                  >
                    <option value={0}>Choose an existing piece</option>
                    {pieces.map((piece) => (
                      <option key={piece.id} value={piece.id}>
                        T{piece.tier} · {piece.title}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>

                <FormField label="Finished at">
                  <Input
                    type="datetime-local"
                    value={toDatetimeLocalValue(editor.form.finishedAt)}
                    onChange={(event) =>
                      onPlayChange((current) => ({
                        ...current,
                        finishedAt: fromDatetimeLocalValue(event.target.value),
                      }))
                    }
                  />
                </FormField>
              </div>

              {editor.form.publishedAt ? (
                <p className="text-sm text-muted-foreground">
                  Published at: {formatDate(editor.form.publishedAt)}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Saving..."
                    : editor.mode === "create"
                      ? "Save play"
                      : "Update play"}
                </Button>
                <Button type="button" variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                {editor.mode === "edit" ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    className="border-[#E84C3D]/40 text-[#b4372b] hover:bg-[#E84C3D]/10 hover:text-[#8f2b22]"
                    onClick={() => void onDeletePlay()}
                  >
                    {busy ? "Deleting..." : "Delete play"}
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function PublicHome() {
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [piecesData, setPiecesData] = useState<PublicPiecesResponse | null>(null)
  const [playsData, setPlaysData] = useState<PublicPlaysResponse | null>(null)
  const [adminPieces, setAdminPieces] = useState<PieceRecord[]>([])
  const [adminPlays, setAdminPlays] = useState<PlayRecord[]>([])
  const [homeEditor, setHomeEditor] = useState<HomeEditor | null>(null)
  const [editorBusy, setEditorBusy] = useState(false)
  const [parseBusy, setParseBusy] = useState(false)
  const [parseWarnings, setParseWarnings] = useState<string[]>([])
  const [editorError, setEditorError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [catalogView, setCatalogView] = useState<"recent" | "pieces">("recent")
  const [recentSort, setRecentSort] = useState<{
    key: RecentSortKey
    direction: SortDirection
  }>({
    key: "finishedAt",
    direction: "desc",
  })
  const [pieceSort, setPieceSort] = useState<{
    key: PieceSortKey
    direction: SortDirection
  }>({
    key: "tier",
    direction: "asc",
  })

  async function refreshPublicHomeData() {
    const [piecesResult, playsResult] = await Promise.all([
      apiRequest<PublicPiecesResponse>("/api/public/pieces"),
      apiRequest<PublicPlaysResponse>("/api/public/plays"),
    ])
    setPiecesData(piecesResult)
    setPlaysData(playsResult)
  }

  useEffect(() => {
    let mounted = true

    void Promise.all([
      apiRequest<PublicProfile>("/api/public/profile"),
      apiRequest<AuthSession>("/api/auth/session"),
      apiRequest<PublicPiecesResponse>("/api/public/pieces"),
      apiRequest<PublicPlaysResponse>("/api/public/plays"),
    ])
      .then(([profileResult, sessionResult, piecesResult, playsResult]) => {
        if (!mounted) {
          return
        }

        setProfile(profileResult)
        setSession(sessionResult)
        setPiecesData(piecesResult)
        setPlaysData(playsResult)
      })
      .finally(() => {
        if (mounted) {
          setLoading(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!session?.isAdmin) {
      setAdminPieces([])
      setAdminPlays([])
      return
    }

    void Promise.all([
      apiRequest<AdminPiecesResponse>("/api/admin/pieces"),
      apiRequest<AdminPlaysResponse>("/api/admin/plays"),
    ])
      .then(([piecesResult, playsResult]) => {
        setAdminPieces(piecesResult.pieces)
        setAdminPlays(playsResult.plays)
      })
      .catch(() => undefined)
  }, [session?.isAdmin])

  const completedPiecesCount = piecesData?.pieces.filter((piece) => piece.isCompleted).length ?? 0
  const totalPiecesCount = piecesData?.pieces.length ?? 0
  const canEditFromHome = Boolean(session?.isAdmin)

  const sortedRecentPlays = useMemo(() => {
    const plays = [...(playsData?.plays ?? [])]
    const modifier = recentSort.direction === "asc" ? 1 : -1

    plays.sort((left, right) => {
      switch (recentSort.key) {
        case "tier":
          return (left.tier - right.tier) * modifier
        case "pieceTitle":
          return left.pieceTitle.localeCompare(right.pieceTitle) * modifier
        case "composer":
          return left.composer.localeCompare(right.composer) * modifier
        case "finishedAt":
          return (
            (new Date(left.finishedAt).getTime() - new Date(right.finishedAt).getTime()) *
            modifier
          )
      }
    })

    return plays
  }, [playsData?.plays, recentSort])

  const sortedPieces = useMemo(() => {
    const pieces = [...(piecesData?.pieces ?? [])]
    const modifier = pieceSort.direction === "asc" ? 1 : -1

    pieces.sort((left, right) => {
      switch (pieceSort.key) {
        case "tier":
          return (left.tier - right.tier) * modifier
        case "title":
          return left.title.localeCompare(right.title) * modifier
        case "composer":
          return left.composer.localeCompare(right.composer) * modifier
        case "status":
          return ((Number(left.isCompleted) - Number(right.isCompleted)) * modifier)
      }
    })

    return pieces
  }, [pieceSort, piecesData?.pieces])

  function toggleRecentSort(key: RecentSortKey) {
    setRecentSort((current) => ({
      key,
      direction:
        current.key === key ? (current.direction === "asc" ? "desc" : "asc") : "asc",
    }))
  }

  function togglePieceSort(key: PieceSortKey) {
    setPieceSort((current) => ({
      key,
      direction:
        current.key === key ? (current.direction === "asc" ? "desc" : "asc") : "asc",
    }))
  }

  async function handleHomeEditorSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!homeEditor) {
      return
    }

    setEditorBusy(true)
    setEditorError(null)

    try {
      if (homeEditor.kind === "piece") {
        const endpoint =
          homeEditor.mode === "create" ? "/api/admin/pieces" : `/api/admin/pieces/${homeEditor.id}`
        const response = await apiRequest<AdminPiecesResponse>(endpoint, {
          method: homeEditor.mode === "create" ? "POST" : "PUT",
          body: JSON.stringify(homeEditor.form),
        })
        setAdminPieces(response.pieces)
      } else {
        const endpoint =
          homeEditor.mode === "create" ? "/api/admin/plays" : `/api/admin/plays/${homeEditor.id}`
        const response = await apiRequest<AdminPlaysResponse>(endpoint, {
          method: homeEditor.mode === "create" ? "POST" : "PUT",
          body: JSON.stringify(homeEditor.form),
        })
        setAdminPlays(response.plays)
      }

      await refreshPublicHomeData()
      setHomeEditor(null)
    } catch (error) {
      setEditorError((error as Error).message)
    } finally {
      setEditorBusy(false)
    }
  }

  async function handleDeleteHomePlay() {
    if (homeEditor?.kind !== "play" || homeEditor.mode !== "edit" || homeEditor.id === null) {
      return
    }

    setEditorBusy(true)
    setEditorError(null)

    try {
      const response = await apiRequest<AdminPlaysResponse>(
        `/api/admin/plays/${homeEditor.id}`,
        {
          method: "DELETE",
        },
      )
      setAdminPlays(response.plays)
      await refreshPublicHomeData()
      setHomeEditor(null)
      setParseWarnings([])
    } catch (error) {
      setEditorError((error as Error).message)
    } finally {
      setEditorBusy(false)
    }
  }

  async function handleAutoParseHomePlay(url: string) {
    if (!url.trim()) {
      setParseWarnings([])
      return
    }

    setParseBusy(true)
    setEditorError(null)

    try {
      const normalizedUrl = normalizeBilibiliUrl(url)
      const result = await apiRequest<ParsePlayResult>("/api/admin/plays/parse", {
        method: "POST",
        body: JSON.stringify({ bilibiliUrl: normalizedUrl }),
      })

      setParseWarnings(result.warnings)
      setHomeEditor((current) =>
        current?.kind === "play"
          ? {
              ...current,
              form: {
                ...current.form,
                bilibiliUrl: normalizedUrl,
                pieceId: result.matchedPieceId ?? current.form.pieceId,
                publishedAt: result.publishedAt,
                finishedAt: result.publishedAt ?? current.form.finishedAt,
              },
            }
          : current,
      )
    } catch (error) {
      setEditorError((error as Error).message)
      setParseWarnings([])
    } finally {
      setParseBusy(false)
    }
  }

  return (
    <div className="page-shell">
      <div className="hero-veil poster-grid relative">
        <AppHeader profile={profile} showAdmin={Boolean(session?.isAdmin)} />

        <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 pb-16 lg:px-10">
          <section className="section-reveal">
            <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,50rem)] lg:justify-center">
              <Card className="overflow-hidden">
                <CardContent className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
                  <div className="overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm">
                    {loading ? (
                      <Skeleton className="size-[148px]" />
                    ) : profile?.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName}
                        className="size-[148px] object-cover"
                      />
                    ) : (
                      <div className="flex size-[148px] items-center justify-center bg-muted font-display text-5xl">
                        C
                      </div>
                    )}
                  </div>
                  <div>
                    <BrandName
                      value={profile?.displayName ?? "Cinyan10"}
                      className="font-brand text-5xl leading-none tracking-[-0.03em]"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:max-w-[50rem]">
                <CardHeader className="mx-auto flex w-full max-w-[46rem] flex-row items-center justify-between gap-4 pb-4">
                  <CardTitle className="text-3xl">Completions</CardTitle>
                  <CardDescription className="text-base text-foreground">
                    {completedPiecesCount}/{totalPiecesCount}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mx-auto w-full max-w-[46rem]">
                  {loading ? (
                    <div className="grid gap-3">
                      {Array.from({ length: 8 }, (_, index) => (
                        <Skeleton key={index} className="h-4 w-full" />
                      ))}
                    </div>
                  ) : (
                    <ProgressBars progress={piecesData?.progress ?? []} />
                  )}
                </CardContent>
              </Card>
            </div>
          </section>

          <section className="section-reveal">
            <Card>
              <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-3xl">
                    {catalogView === "recent" ? "Latest finished plays" : "All pieces"}
                  </CardTitle>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant={catalogView === "recent" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCatalogView("recent")}
                  >
                    Latest plays
                  </Button>
                  <Button
                    variant={catalogView === "pieces" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCatalogView("pieces")}
                  >
                    All pieces
                  </Button>
                  {canEditFromHome ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={
                        catalogView === "recent" ? "Add new play" : "Add new piece"
                      }
                      title={
                        catalogView === "recent" ? "Add new play" : "Add new piece"
                      }
                      onClick={() => {
                        setEditorError(null)
                        setParseWarnings([])
                        setHomeEditor(
                          catalogView === "recent"
                            ? {
                                mode: "create",
                                kind: "play",
                                id: null,
                                form: {
                                  ...EMPTY_PLAY_FORM,
                                  finishedAt: new Date().toISOString(),
                                },
                              }
                            : {
                                mode: "create",
                                kind: "piece",
                                id: null,
                                form: { ...EMPTY_PIECE_FORM },
                              },
                        )
                      }}
                    >
                      +
                    </Button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {catalogView === "recent" ? (
                  <table className="w-full min-w-[720px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border/70 text-sm text-muted-foreground">
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Tier"
                            active={recentSort.key === "tier"}
                            direction={recentSort.direction}
                            onClick={() => toggleRecentSort("tier")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Piece"
                            active={recentSort.key === "pieceTitle"}
                            direction={recentSort.direction}
                            onClick={() => toggleRecentSort("pieceTitle")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Composer"
                            active={recentSort.key === "composer"}
                            direction={recentSort.direction}
                            onClick={() => toggleRecentSort("composer")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Finished"
                            active={recentSort.key === "finishedAt"}
                            direction={recentSort.direction}
                            onClick={() => toggleRecentSort("finishedAt")}
                          />
                        </th>
                        {canEditFromHome ? (
                          <th className="py-3 font-semibold text-muted-foreground">
                            Edit
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedRecentPlays.map((play) => (
                        <tr key={play.id} className="border-b border-border/50 last:border-b-0">
                          <td className="py-4 pr-4">
                            <TierBadge tier={play.tier} />
                          </td>
                          <td className="py-4 pr-4 font-semibold">
                            <a
                              href={play.bilibiliUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="transition-colors hover:text-accent-strong hover:underline"
                            >
                              {play.pieceTitle}
                            </a>
                          </td>
                          <td className="py-4 pr-4 text-muted-foreground">
                            {play.composer}
                          </td>
                          <td className="py-4 pr-4 text-muted-foreground">
                            {formatDate(play.finishedAt)}
                          </td>
                          {canEditFromHome ? (
                            <td className="py-4">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditorError(null)
                                  setParseWarnings([])
                                  setHomeEditor({
                                    mode: "edit",
                                    kind: "play",
                                    id: play.id,
                                    form: {
                                      pieceId: play.pieceId,
                                      bilibiliUrl: play.bilibiliUrl,
                                      publishedAt: play.publishedAt,
                                      finishedAt: play.finishedAt,
                                    },
                                  })
                                }}
                              >
                                Edit
                              </Button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full min-w-[720px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border/70 text-sm text-muted-foreground">
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Tier"
                            active={pieceSort.key === "tier"}
                            direction={pieceSort.direction}
                            onClick={() => togglePieceSort("tier")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Piece"
                            active={pieceSort.key === "title"}
                            direction={pieceSort.direction}
                            onClick={() => togglePieceSort("title")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Composer"
                            active={pieceSort.key === "composer"}
                            direction={pieceSort.direction}
                            onClick={() => togglePieceSort("composer")}
                          />
                        </th>
                        <th className="py-3 pr-4">
                          <SortHeader
                            label="Status"
                            active={pieceSort.key === "status"}
                            direction={pieceSort.direction}
                            onClick={() => togglePieceSort("status")}
                          />
                        </th>
                        {canEditFromHome ? (
                          <th className="py-3 font-semibold text-muted-foreground">
                            Edit
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedPieces.map((piece) => (
                        <tr key={piece.id} className="border-b border-border/50 last:border-b-0">
                          <td className="py-4 pr-4">
                            <TierBadge tier={piece.tier} />
                          </td>
                          <td className="py-4 pr-4 font-semibold">
                            {piece.referenceUrl ? (
                              <a
                                href={piece.referenceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="transition-colors hover:text-accent-strong hover:underline"
                              >
                                {piece.title}
                              </a>
                            ) : (
                              piece.title
                            )}
                          </td>
                          <td className="py-4 pr-4 text-muted-foreground">
                            {piece.composer}
                          </td>
                          <td className="py-4 pr-4 text-muted-foreground">
                            <CompletionBadge isCompleted={piece.isCompleted} />
                          </td>
                          {canEditFromHome ? (
                            <td className="py-4">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditorError(null)
                                  setParseWarnings([])
                                  setHomeEditor({
                                    mode: "edit",
                                    kind: "piece",
                                    id: piece.id,
                                    form: {
                                      title: piece.title,
                                      composer: piece.composer,
                                      tier: piece.tier,
                                      referenceUrl: piece.referenceUrl,
                                      isActive: piece.isActive,
                                    },
                                  })
                                }}
                              >
                                Edit
                              </Button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </section>
        </main>
        <HomeEditModal
          editor={homeEditor}
          pieces={adminPieces}
          plays={adminPlays}
          busy={editorBusy}
          parseBusy={parseBusy}
          parseWarnings={parseWarnings}
          error={editorError}
          onClose={() => {
            if (!editorBusy) {
              setHomeEditor(null)
              setEditorError(null)
              setParseWarnings([])
            }
          }}
          onPieceChange={(updater) =>
            setHomeEditor((current) =>
              current?.kind === "piece"
                ? {
                    ...current,
                    form: updater(current.form),
                  }
                : current,
            )
          }
          onPlayChange={(updater) =>
            setHomeEditor((current) =>
              current?.kind === "play"
                ? {
                    ...current,
                    form: updater(current.form),
                  }
                : current,
            )
          }
          onAutoParsePlay={handleAutoParseHomePlay}
          onDeletePlay={handleDeleteHomePlay}
          onSubmit={handleHomeEditorSubmit}
        />
      </div>
    </div>
  )
}

function NativeSelect({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={[
        "h-11 w-full rounded-2xl border border-border bg-background/70 px-4 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/40",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  )
}

function FormField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-2 text-sm">
      <span className="font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function AdminNav({ section }: { section: AdminSection }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button asChild variant={section === "plays" ? "default" : "outline"}>
        <a href="/admin/plays">Manage plays</a>
      </Button>
      <Button asChild variant={section === "pieces" ? "default" : "outline"}>
        <a href="/admin/pieces">Manage pieces</a>
      </Button>
    </div>
  )
}

function PieceManager({
  pieces,
  pieceEditId,
  pieceForm,
  busy,
  onSave,
  onReset,
  onEdit,
  setPieceForm,
}: {
  pieces: PieceRecord[]
  pieceEditId: number | null
  pieceForm: PieceInput
  busy: string | null
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
  onReset: () => void
  onEdit: (piece: PieceRecord) => void
  setPieceForm: Dispatch<SetStateAction<PieceInput>>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-4xl">Manage pieces</CardTitle>
        <CardDescription>
          Keep the catalog clean, assign the tier, and optionally attach a piece
          link for public viewing.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-8">
        <form className="grid gap-4" onSubmit={onSave}>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Title">
              <Input
                value={pieceForm.title}
                onChange={(event) =>
                  setPieceForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField label="Composer">
              <Input
                value={pieceForm.composer}
                onChange={(event) =>
                  setPieceForm((current) => ({
                    ...current,
                    composer: event.target.value,
                  }))
                }
              />
            </FormField>
          </div>

          <div className="grid gap-4 md:grid-cols-[160px_minmax(0,1fr)]">
            <FormField label="Tier">
              <NativeSelect
                value={pieceForm.tier}
                onChange={(event) =>
                  setPieceForm((current) => ({
                    ...current,
                    tier: Number(event.target.value),
                  }))
                }
              >
                {Array.from({ length: 8 }, (_, index) => index + 1).map((tier) => (
                  <option key={tier} value={tier}>
                    T{tier}
                  </option>
                ))}
              </NativeSelect>
            </FormField>

            <FormField label="Piece link (optional)">
              <Input
                value={pieceForm.referenceUrl ?? ""}
                placeholder="https://..."
                onChange={(event) =>
                  setPieceForm((current) => ({
                    ...current,
                    referenceUrl: event.target.value || null,
                  }))
                }
              />
            </FormField>
          </div>

          <label className="flex items-center gap-3 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={pieceForm.isActive}
              onChange={(event) =>
                setPieceForm((current) => ({
                  ...current,
                  isActive: event.target.checked,
                }))
              }
            />
            Show this piece on the public site
          </label>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy === "piece"}>
              {busy === "piece"
                ? "Saving..."
                : pieceEditId === null
                  ? "Create piece"
                  : "Update piece"}
            </Button>
            <Button type="button" variant="outline" onClick={onReset}>
              Reset
            </Button>
          </div>
        </form>

        <Separator />

        <div className="grid gap-3">
          {pieces.map((piece) => (
            <button
              key={piece.id}
              type="button"
              className="rounded-[1.5rem] border border-border/70 bg-background/55 p-4 text-left transition hover:bg-background/80"
              onClick={() => onEdit(piece)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <p className="font-semibold">{piece.title}</p>
                  <p className="text-sm text-muted-foreground">{piece.composer}</p>
                  {piece.referenceUrl ? (
                    <span className="text-xs text-muted-foreground">
                      Has public piece link
                    </span>
                  ) : null}
                </div>
                <TierBadge tier={piece.tier} />
              </div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function PlayManager({
  pieces,
  plays,
  playEditId,
  playForm,
  parseUrl,
  parseWarnings,
  busy,
  onParse,
  onSave,
  onReset,
  onEdit,
  setParseUrl,
  setPlayForm,
}: {
  pieces: PieceRecord[]
  plays: PlayRecord[]
  playEditId: number | null
  playForm: PlayInput
  parseUrl: string
  parseWarnings: string[]
  busy: string | null
  onParse: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
  onSave: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
  onReset: () => void
  onEdit: (play: PlayRecord) => void
  setParseUrl: Dispatch<SetStateAction<string>>
  setPlayForm: Dispatch<SetStateAction<PlayInput>>
}) {
  const duplicatePiecePlay =
    playForm.pieceId > 0
      ? plays.find(
          (play) =>
            play.pieceId === playForm.pieceId &&
            (playEditId === null || play.id !== playEditId),
        ) ?? null
      : null

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-4xl">Manage plays</CardTitle>
          <CardDescription>
            Paste a Bilibili URL, auto-match the existing piece, then confirm the
            finish date and save.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <form className="flex flex-col gap-4" onSubmit={onParse}>
            <FormField label="Bilibili URL">
              <Input
                value={parseUrl}
                onChange={(event) => setParseUrl(event.target.value)}
                onBlur={(event) =>
                  setParseUrl(normalizeBilibiliUrl(event.target.value))
                }
                placeholder="https://www.bilibili.com/video/..."
              />
            </FormField>
            <div>
              <Button type="submit" disabled={busy === "parse"}>
                {busy === "parse" ? "Parsing..." : "Parse and assign"}
              </Button>
            </div>
          </form>

          {parseWarnings.length > 0 ? (
            <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4 text-sm text-muted-foreground">
              <p className="mb-2 font-semibold text-foreground">Parse warnings</p>
              <ul className="grid gap-1">
                {parseWarnings.map((warning) => (
                  <li key={warning}>• {warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <Separator />

          <form className="grid gap-4" onSubmit={onSave}>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Selected piece">
                <NativeSelect
                  value={playForm.pieceId}
                  onChange={(event) =>
                    setPlayForm((current) => ({
                      ...current,
                      pieceId: Number(event.target.value),
                    }))
                  }
                >
                  <option value={0}>Choose an existing piece</option>
                  {pieces.map((piece) => (
                    <option key={piece.id} value={piece.id}>
                      T{piece.tier} · {piece.title}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>

              <FormField label="Finished at">
                <Input
                  type="datetime-local"
                  value={toDatetimeLocalValue(playForm.finishedAt)}
                  onChange={(event) =>
                    setPlayForm((current) => ({
                      ...current,
                      finishedAt: fromDatetimeLocalValue(event.target.value),
                    }))
                  }
                />
              </FormField>
            </div>

            {duplicatePiecePlay ? (
              <div className="rounded-[1.25rem] border border-amber-300/60 bg-amber-50/80 p-4 text-sm text-amber-900">
                This piece already has a saved play from{" "}
                {formatDate(duplicatePiecePlay.finishedAt)}. You can still add another
                play, but it will not increase completions again.
              </div>
            ) : null}

            <FormField label="Video URL">
              <Input
                value={playForm.bilibiliUrl}
                onChange={(event) =>
                  setPlayForm((current) => ({
                    ...current,
                    bilibiliUrl: event.target.value,
                  }))
                }
                onBlur={(event) =>
                  setPlayForm((current) => ({
                    ...current,
                    bilibiliUrl: normalizeBilibiliUrl(event.target.value),
                  }))
                }
              />
            </FormField>

            {playForm.publishedAt ? (
              <p className="text-sm text-muted-foreground">
                Auto-detected published date: {formatDate(playForm.publishedAt)}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={busy === "play"}>
                {busy === "play"
                  ? "Saving..."
                  : playEditId === null
                    ? "Save play"
                    : "Update play"}
              </Button>
              <Button type="button" variant="outline" onClick={onReset}>
                Reset
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-4xl">Saved plays</CardTitle>
          <CardDescription>
            Edit the selected piece, finish date, or source URL for existing
            entries.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {plays.map((play) => (
            <button
              key={play.id}
              type="button"
              className="rounded-[1.5rem] border border-border/70 bg-background/55 p-4 text-left transition hover:bg-background/80"
              onClick={() => onEdit(play)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <p className="font-semibold">{play.pieceTitle}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(play.finishedAt)} · {play.composer}
                  </p>
                </div>
                <TierBadge tier={play.tier} />
              </div>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function AdminPage({ section }: { section: AdminSection }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [state, setState] = useState<AdminState>("loading")
  const [pieces, setPieces] = useState<PieceRecord[]>([])
  const [plays, setPlays] = useState<PlayRecord[]>([])
  const [pieceForm, setPieceForm] = useState<PieceInput>(EMPTY_PIECE_FORM)
  const [playForm, setPlayForm] = useState<PlayInput>(EMPTY_PLAY_FORM)
  const [pieceEditId, setPieceEditId] = useState<number | null>(null)
  const [playEditId, setPlayEditId] = useState<number | null>(null)
  const [parseUrl, setParseUrl] = useState("")
  const [parseWarnings, setParseWarnings] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  function setPieceForEdit(piece: PieceRecord) {
    setPieceEditId(piece.id)
    setPieceForm({
      title: piece.title,
      composer: piece.composer,
      tier: piece.tier,
      referenceUrl: piece.referenceUrl,
      isActive: piece.isActive,
    })
  }

  function setPlayForEdit(play: PlayRecord) {
    setPlayEditId(play.id)
    setParseUrl(play.bilibiliUrl)
    setPlayForm({
      pieceId: play.pieceId,
      bilibiliUrl: play.bilibiliUrl,
      publishedAt: play.publishedAt,
      finishedAt: play.finishedAt,
    })
  }

  async function loadAdminData() {
    setState("loading")
    setNotice(null)

    try {
      const [profileResult, piecesResult, playsResult] = await Promise.all([
        apiRequest<PublicProfile>("/api/public/profile"),
        apiRequest<AdminPiecesResponse>("/api/admin/pieces"),
        apiRequest<AdminPlaysResponse>("/api/admin/plays"),
      ])

      setProfile(profileResult)
      setPieces(piecesResult.pieces)
      setPlays(playsResult.plays)
      setState("ready")
    } catch (error) {
      const status = (error as Error & { status?: number }).status
      if (status === 401) {
        setState("signed_out")
        return
      }

      if (status === 403) {
        setState("forbidden")
        return
      }

      setNotice((error as Error).message)
      setState("signed_out")
    }
  }

  useEffect(() => {
    void apiRequest<PublicProfile>("/api/public/profile")
      .then(setProfile)
      .catch(() => undefined)
    void loadAdminData()
  }, [])

  useEffect(() => {
    if (state !== "ready") {
      return
    }

    const editParam = new URLSearchParams(window.location.search).get("edit")
    if (!editParam) {
      return
    }

    const editId = Number(editParam)
    if (!Number.isInteger(editId) || editId <= 0) {
      return
    }

    if (section === "pieces") {
      const piece = pieces.find((item) => item.id === editId)
      if (piece) {
        setPieceForEdit(piece)
      }
      return
    }

    const play = plays.find((item) => item.id === editId)
    if (play) {
      setPlayForEdit(play)
    }
  }, [pieces, plays, section, state])

  async function handleSavePiece(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy("piece")
    setNotice(null)

    try {
      const endpoint =
        pieceEditId === null ? "/api/admin/pieces" : `/api/admin/pieces/${pieceEditId}`
      const response = await apiRequest<AdminPiecesResponse>(endpoint, {
        method: pieceEditId === null ? "POST" : "PUT",
        body: JSON.stringify(pieceForm),
      })
      setPieces(response.pieces)
      setPieceForm(EMPTY_PIECE_FORM)
      setPieceEditId(null)
      setNotice(pieceEditId === null ? "Piece created." : "Piece updated.")
    } catch (error) {
      setNotice((error as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function handleParseLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy("parse")
    setNotice(null)

    try {
      const normalizedUrl = normalizeBilibiliUrl(parseUrl)
      const result = await apiRequest<ParsePlayResult>("/api/admin/plays/parse", {
        method: "POST",
        body: JSON.stringify({ bilibiliUrl: normalizedUrl }),
      })

      setParseWarnings(result.warnings)
      setParseUrl(normalizedUrl)
      setPlayForm((current) => ({
        ...current,
        bilibiliUrl: normalizedUrl,
        pieceId: result.matchedPieceId ?? current.pieceId,
        publishedAt: result.publishedAt,
        finishedAt: result.publishedAt ?? current.finishedAt,
      }))

      setNotice(
        result.matchedPieceTitle
          ? `Matched existing piece: ${result.matchedPieceTitle}`
          : "Parsed the link, but no existing piece matched automatically.",
      )
    } catch (error) {
      setNotice((error as Error).message)
      setParseWarnings([])
    } finally {
      setBusy(null)
    }
  }

  async function handleSavePlay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy("play")
    setNotice(null)

    try {
      const endpoint =
        playEditId === null ? "/api/admin/plays" : `/api/admin/plays/${playEditId}`
      const response = await apiRequest<AdminPlaysResponse>(endpoint, {
        method: playEditId === null ? "POST" : "PUT",
        body: JSON.stringify(playForm),
      })
      setPlays(response.plays)
      setPlayForm(EMPTY_PLAY_FORM)
      setPlayEditId(null)
      setParseWarnings([])
      setParseUrl("")
      setNotice(playEditId === null ? "Play saved." : "Play updated.")
    } catch (error) {
      setNotice((error as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function handleLogout() {
    setBusy("logout")

    try {
      await apiRequest<void>("/api/auth/logout", { method: "POST" })
      setState("signed_out")
      setNotice("Logged out.")
    } catch (error) {
      setNotice((error as Error).message)
    } finally {
      setBusy(null)
    }
  }

  function resetPieceForm() {
    setPieceEditId(null)
    setPieceForm(EMPTY_PIECE_FORM)
  }

  function resetPlayForm() {
    setPlayEditId(null)
    setPlayForm(EMPTY_PLAY_FORM)
    setParseWarnings([])
    setParseUrl("")
  }

  return (
    <div className="page-shell">
      <AppHeader profile={profile} showAdmin={state === "ready"} />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pb-16 lg:px-10">
        <Card>
          <CardHeader>
            <CardTitle>Private repertoire desk</CardTitle>
            <CardDescription>
              Sign in at <a href="/admin" className="underline">/admin</a>, then use
              separate pages to manage pieces and plays.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <AdminNav section={section} />
            {state === "ready" ? (
              <Button
                variant="outline"
                onClick={() => void handleLogout()}
                disabled={busy === "logout"}
              >
                {busy === "logout" ? "Logging out..." : "Logout"}
              </Button>
            ) : null}
          </CardContent>
        </Card>

        {notice ? (
          <Card className="rounded-[1.5rem] border-accent/20 bg-[rgba(179,110,47,0.08)]">
            <CardContent className="p-5 text-sm text-accent-strong">
              {notice}
            </CardContent>
          </Card>
        ) : null}

        {state === "loading" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : null}

        {state === "signed_out" ? (
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Steam login required</CardTitle>
              <CardDescription>
                The admin workspace is private. Use Steam login to continue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild size="lg">
                <a href="/api/auth/steam/start">Sign in with Steam</a>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {state === "forbidden" ? (
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Access denied</CardTitle>
              <CardDescription>
                This Steam account signed in successfully but is not the allowed
                admin account for this site.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex gap-3">
              <Button asChild variant="outline">
                <a href="/api/auth/steam/start">Try another Steam account</a>
              </Button>
              <Button variant="ghost" onClick={() => void handleLogout()}>
                Clear session
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {state === "ready" && section === "pieces" ? (
          <PieceManager
            pieces={pieces}
            pieceEditId={pieceEditId}
            pieceForm={pieceForm}
            busy={busy}
            onSave={handleSavePiece}
            onReset={resetPieceForm}
            onEdit={setPieceForEdit}
            setPieceForm={setPieceForm}
          />
        ) : null}

        {state === "ready" && section === "plays" ? (
          <PlayManager
            pieces={pieces}
            plays={plays}
            playEditId={playEditId}
            playForm={playForm}
            parseUrl={parseUrl}
            parseWarnings={parseWarnings}
            busy={busy}
            onParse={handleParseLink}
            onSave={handleSavePlay}
            onReset={resetPlayForm}
            onEdit={setPlayForEdit}
            setParseUrl={setParseUrl}
            setPlayForm={setPlayForm}
          />
        ) : null}
      </main>
    </div>
  )
}

export function App() {
  const pathname = window.location.pathname

  if (pathname.startsWith("/admin")) {
    const section: AdminSection = pathname.startsWith("/admin/pieces")
      ? "pieces"
      : "plays"
    return <AdminPage section={section} />
  }

  return <PublicHome />
}
