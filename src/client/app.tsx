import {
  type ReactNode,
  type SelectHTMLAttributes,
  useEffect,
  useMemo,
  useState,
} from "react"
import type {
  AdminPiecesResponse,
  AdminPlaysResponse,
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
import { formatDateInputValue } from "@shared/pieces"
import { Badge } from "@/components/ui/badge"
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
import { Textarea } from "@/components/ui/textarea"
import {
  apiRequest,
  formatDate,
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "@/lib/utils"

type AdminState = "loading" | "signed_out" | "forbidden" | "ready"

const TIER_COLORS = {
  1: "#759c5a",
  2: "#5f8661",
  3: "#c78a3f",
  4: "#cd7632",
  5: "#be5739",
  6: "#944031",
  7: "#7d4f96",
  8: "#b04d7a",
} as const

const EMPTY_PIECE_FORM: PieceInput = {
  title: "",
  composer: "",
  tier: 1,
  notes: "",
  isActive: true,
}

const EMPTY_PLAY_FORM: PlayInput = {
  pieceId: 0,
  bilibiliUrl: "",
  rawTitle: "",
  parsedTier: null,
  parsedPieceTitle: "",
  parsedComposer: "",
  publishedAt: null,
  finishedAt: new Date().toISOString(),
  notes: "",
}

function AppHeader({
  profile,
  adminHref,
}: {
  profile: PublicProfile | null
  adminHref: string
}) {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
      <a href="/" className="flex items-center gap-4">
        <div className="flex size-12 items-center justify-center rounded-full border border-border/70 bg-card shadow-sm">
          <span className="font-display text-2xl">C</span>
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
            Personal repertoire
          </span>
          <span className="font-display text-3xl leading-none">Cinyan10</span>
        </div>
      </a>

      <nav className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <a href="/#progress">Progress</a>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href="/#pieces">Pieces</a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={adminHref}>{profile ? "Admin" : "Loading"}</a>
        </Button>
      </nav>
    </header>
  )
}

function ProgressBars({ progress }: { progress: TierProgress[] }) {
  return (
    <div className="grid gap-4">
      {progress.map((item) => {
        const percent =
          item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100)

        return (
          <div
            key={item.tier}
            className="grid items-center gap-3 sm:grid-cols-[56px_minmax(0,1fr)_120px]"
          >
            <span className="text-sm font-semibold text-muted-foreground">
              T{item.tier}
            </span>
            <div className="overflow-hidden rounded-full bg-muted">
              <div
                className="h-5 rounded-full transition-[width] duration-500"
                style={{
                  width: `${percent}%`,
                  backgroundColor: TIER_COLORS[item.tier as keyof typeof TIER_COLORS],
                }}
              />
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground sm:justify-end sm:gap-3">
              <span>{item.completed}/{item.total}</span>
              <span>{percent}%</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function PublicHome() {
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [piecesData, setPiecesData] = useState<PublicPiecesResponse | null>(null)
  const [playsData, setPlaysData] = useState<PublicPlaysResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedTier, setSelectedTier] = useState<number | "all">("all")

  useEffect(() => {
    let mounted = true

    void Promise.all([
      apiRequest<PublicProfile>("/api/public/profile"),
      apiRequest<PublicPiecesResponse>("/api/public/pieces"),
      apiRequest<PublicPlaysResponse>("/api/public/plays"),
    ])
      .then(([profileResult, piecesResult, playsResult]) => {
        if (!mounted) {
          return
        }

        setProfile(profileResult)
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

  const filteredPieces = useMemo(() => {
    const pieces = piecesData?.pieces ?? []
    if (selectedTier === "all") {
      return pieces
    }
    return pieces.filter((piece) => piece.tier === selectedTier)
  }, [piecesData?.pieces, selectedTier])

  return (
    <div className="page-shell">
      <div className="hero-veil poster-grid relative">
        <AppHeader profile={profile} adminHref="/admin" />

        <main className="mx-auto flex max-w-7xl flex-col gap-24 px-6 pb-20 lg:px-10">
          <section className="section-reveal relative grid min-h-[calc(100svh-7rem)] items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(380px,0.95fr)]">
            <div className="max-w-2xl">
              <Badge variant="accent" className="mb-6 w-fit">
                Piano Progress Bars
              </Badge>
              <p className="mb-4 text-sm font-semibold uppercase tracking-[0.38em] text-muted-foreground">
                Repertoire journal
              </p>
              <h1 className="font-display text-6xl leading-[0.95] text-foreground sm:text-7xl lg:text-[7.5rem]">
                Cinyan10
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
                {profile?.headline ??
                  "Building a piano repertoire one tier at a time."}
              </p>
              <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
                {profile?.bio ??
                  "A public notebook of finished pieces, current difficulty curve, and recent uploads from Bilibili."}
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <a href="#progress">View progress</a>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a href="#recent">Recent finishes</a>
                </Button>
              </div>
            </div>

            <div className="relative isolate flex items-center justify-center">
              <div className="float-slow absolute left-8 top-8 size-24 rounded-full bg-[rgba(179,110,47,0.14)] blur-2xl" />
              <div className="float-delayed absolute right-10 top-24 size-32 rounded-full bg-[rgba(89,61,31,0.12)] blur-2xl" />
              <div className="float-slow absolute bottom-10 left-12 size-36 rounded-full bg-[rgba(255,255,255,0.32)] blur-3xl" />

              <div className="relative w-full max-w-xl rounded-[2.5rem] border border-white/50 bg-[linear-gradient(180deg,rgba(255,250,245,0.92),rgba(247,239,230,0.84))] p-6 shadow-[0_30px_80px_rgba(64,44,24,0.14)] backdrop-blur-md">
                <div className="hero-keyboard mb-6 h-44 rounded-[2rem]" />
                <div className="grid gap-6 sm:grid-cols-[136px_minmax(0,1fr)]">
                  <div className="overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm">
                    {loading ? (
                      <Skeleton className="size-[136px]" />
                    ) : profile?.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName}
                        className="size-[136px] object-cover"
                      />
                    ) : (
                      <div className="flex size-[136px] items-center justify-center bg-muted font-display text-5xl">
                        C
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col justify-between gap-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                        Steam identity
                      </p>
                      <h2 className="mt-2 font-display text-4xl">
                        {profile?.displayName ?? "Cinyan10"}
                      </h2>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                          Catalog size
                        </p>
                        <p className="mt-2 text-3xl font-semibold">
                          {piecesData?.pieces.length ?? 0}
                        </p>
                      </div>
                      <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                          Finished pieces
                        </p>
                        <p className="mt-2 text-3xl font-semibold">
                          {piecesData?.pieces.filter((piece) => piece.isCompleted).length ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="progress" className="section-reveal grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="max-w-lg">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                Difficulty overview
              </p>
              <h2 className="mt-3 font-display text-5xl leading-none">
                Progress by tier
              </h2>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">
                Each bar tracks finished pieces against the current repertoire
                catalog for that tier. A piece counts once, even if there are
                multiple performance uploads.
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-4xl">Completion bars</CardTitle>
                <CardDescription>
                  Inspired by the tier progress rhythm from the referenced
                  KZCharm profile, translated into a warmer piano surface.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="grid gap-4">
                    {Array.from({ length: 8 }, (_, index) => (
                      <Skeleton key={index} className="h-5 w-full" />
                    ))}
                  </div>
                ) : (
                  <ProgressBars progress={piecesData?.progress ?? []} />
                )}
              </CardContent>
            </Card>
          </section>

          <section id="recent" className="section-reveal grid gap-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                  Recent performances
                </p>
                <h2 className="mt-3 font-display text-5xl leading-none">
                  Latest finishes
                </h2>
              </div>
              <p className="max-w-lg text-sm leading-7 text-muted-foreground">
                New uploads are ordered by finished date, not by catalog tier,
                so the page reads like a real playing timeline.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {(playsData?.plays ?? []).map((play) => (
                <Card key={play.id} className="overflow-hidden">
                  <CardContent className="grid gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                    <div
                      className="flex size-16 items-center justify-center rounded-[1.5rem] text-lg font-bold text-white"
                      style={{
                        backgroundColor: TIER_COLORS[play.tier as keyof typeof TIER_COLORS],
                      }}
                    >
                      T{play.tier}
                    </div>
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-semibold">{play.pieceTitle}</h3>
                        <Badge>{play.composer}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(play.finishedAt)}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <Button asChild variant="outline" size="sm">
                          <a href={play.bilibiliUrl} target="_blank" rel="noreferrer">
                            Open Bilibili
                          </a>
                        </Button>
                        <span className="text-sm text-muted-foreground">
                          {play.rawTitle}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section id="pieces" className="section-reveal grid gap-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
                  Catalog
                </p>
                <h2 className="mt-3 font-display text-5xl leading-none">
                  Pieces by difficulty
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedTier === "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedTier("all")}
                >
                  All
                </Button>
                {Array.from({ length: 8 }, (_, index) => index + 1).map((tier) => (
                  <Button
                    key={tier}
                    variant={selectedTier === tier ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedTier(tier)}
                  >
                    T{tier}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredPieces.map((piece) => (
                <Card key={piece.id} className="rounded-[1.75rem]">
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-lg font-semibold leading-snug">{piece.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {piece.composer}
                        </p>
                      </div>
                      <div
                        className="rounded-full px-3 py-1 text-xs font-semibold text-white"
                        style={{
                          backgroundColor:
                            TIER_COLORS[piece.tier as keyof typeof TIER_COLORS],
                        }}
                      >
                        T{piece.tier}
                      </div>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        {piece.isCompleted ? "Finished and logged" : "Still in the queue"}
                      </span>
                      <Badge variant={piece.isCompleted ? "success" : "default"}>
                        {piece.isCompleted ? "Complete" : "Open"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </main>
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

function AdminPage() {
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
      const result = await apiRequest<ParsePlayResult>("/api/admin/plays/parse", {
        method: "POST",
        body: JSON.stringify({ bilibiliUrl: parseUrl }),
      })
      setParseWarnings(result.warnings)
      setPlayForm((current) => ({
        ...current,
        bilibiliUrl: parseUrl,
        rawTitle: result.rawTitle,
        parsedTier: result.parsedTier,
        parsedPieceTitle: result.parsedPieceTitle ?? "",
        parsedComposer: result.parsedComposer ?? "",
        publishedAt: result.publishedAt,
        finishedAt: result.publishedAt ?? current.finishedAt,
        pieceId: result.matchedPieceId ?? current.pieceId,
      }))
      setNotice("Link parsed. Review the fields before saving.")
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

  const adminIntro = (
    <Card>
      <CardHeader>
        <CardTitle>Private repertoire desk</CardTitle>
        <CardDescription>
          Manage the piece catalog, parse Bilibili links, and keep the public
          progress bars in sync with real finishes.
        </CardDescription>
      </CardHeader>
    </Card>
  )

  return (
    <div className="page-shell">
      <AppHeader profile={profile} adminHref="/" />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pb-16 lg:px-10">
        {adminIntro}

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
                The admin workspace is private. Sign in with Steam to continue.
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
                You signed in successfully, but this Steam account is not on the
                admin allowlist for this site.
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

        {state === "ready" ? (
          <>
            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => void handleLogout()}
                disabled={busy === "logout"}
              >
                {busy === "logout" ? "Logging out..." : "Logout"}
              </Button>
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
              <Card>
                <CardHeader>
                  <CardTitle className="text-4xl">
                    Piece management
                  </CardTitle>
                  <CardDescription>
                    Create or edit the active repertoire catalog. Pieces are the
                    source of truth for the public tier bars.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-8">
                  <form className="grid gap-4" onSubmit={handleSavePiece}>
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
                          {Array.from({ length: 8 }, (_, index) => index + 1).map(
                            (tier) => (
                              <option key={tier} value={tier}>
                                T{tier}
                              </option>
                            ),
                          )}
                        </NativeSelect>
                      </FormField>
                      <FormField label="Notes">
                        <Textarea
                          value={pieceForm.notes ?? ""}
                          onChange={(event) =>
                            setPieceForm((current) => ({
                              ...current,
                              notes: event.target.value,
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
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setPieceEditId(null)
                          setPieceForm(EMPTY_PIECE_FORM)
                        }}
                      >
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
                        onClick={() => {
                          setPieceEditId(piece.id)
                          setPieceForm({
                            title: piece.title,
                            composer: piece.composer,
                            tier: piece.tier,
                            notes: piece.notes ?? "",
                            isActive: piece.isActive,
                          })
                        }}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold">{piece.title}</p>
                            <p className="text-sm text-muted-foreground">
                              {piece.composer}
                            </p>
                          </div>
                          <Badge>{`T${piece.tier}`}</Badge>
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-4xl">
                      Add play from link
                    </CardTitle>
                    <CardDescription>
                      Paste a Bilibili URL, parse what is available, then confirm
                      the selected piece and finish date before saving.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-6">
                    <form className="flex flex-col gap-4" onSubmit={handleParseLink}>
                      <FormField label="Bilibili URL">
                        <Input
                          value={parseUrl}
                          onChange={(event) => setParseUrl(event.target.value)}
                          placeholder="https://www.bilibili.com/video/..."
                        />
                      </FormField>
                      <div>
                        <Button type="submit" disabled={busy === "parse"}>
                          {busy === "parse" ? "Parsing..." : "Parse link"}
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

                    <form className="grid gap-4" onSubmit={handleSavePlay}>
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

                      <div className="grid gap-4 md:grid-cols-2">
                        <FormField label="Raw title">
                          <Input
                            value={playForm.rawTitle}
                            onChange={(event) =>
                              setPlayForm((current) => ({
                                ...current,
                                rawTitle: event.target.value,
                              }))
                            }
                          />
                        </FormField>
                        <FormField label="Video URL">
                          <Input
                            value={playForm.bilibiliUrl}
                            onChange={(event) =>
                              setPlayForm((current) => ({
                                ...current,
                                bilibiliUrl: event.target.value,
                              }))
                            }
                          />
                        </FormField>
                      </div>

                      <div className="grid gap-4 md:grid-cols-3">
                        <FormField label="Parsed tier">
                          <NativeSelect
                            value={playForm.parsedTier ?? ""}
                            onChange={(event) =>
                              setPlayForm((current) => ({
                                ...current,
                                parsedTier: event.target.value
                                  ? Number(event.target.value)
                                  : null,
                              }))
                            }
                          >
                            <option value="">Unknown</option>
                            {Array.from({ length: 8 }, (_, index) => index + 1).map(
                              (tier) => (
                                <option key={tier} value={tier}>
                                  T{tier}
                                </option>
                              ),
                            )}
                          </NativeSelect>
                        </FormField>
                        <FormField label="Parsed piece title">
                          <Input
                            value={playForm.parsedPieceTitle ?? ""}
                            onChange={(event) =>
                              setPlayForm((current) => ({
                                ...current,
                                parsedPieceTitle: event.target.value,
                              }))
                            }
                          />
                        </FormField>
                        <FormField label="Parsed composer">
                          <Input
                            value={playForm.parsedComposer ?? ""}
                            onChange={(event) =>
                              setPlayForm((current) => ({
                                ...current,
                                parsedComposer: event.target.value,
                              }))
                            }
                          />
                        </FormField>
                      </div>

                      <FormField label="Published at">
                        <Input
                          type="datetime-local"
                          value={formatDateInputValue(playForm.publishedAt)}
                          onChange={(event) =>
                            setPlayForm((current) => ({
                              ...current,
                              publishedAt: event.target.value
                                ? fromDatetimeLocalValue(event.target.value)
                                : null,
                            }))
                          }
                        />
                      </FormField>

                      <FormField label="Notes">
                        <Textarea
                          value={playForm.notes ?? ""}
                          onChange={(event) =>
                            setPlayForm((current) => ({
                              ...current,
                              notes: event.target.value,
                            }))
                          }
                        />
                      </FormField>

                      <div className="flex flex-wrap gap-3">
                        <Button type="submit" disabled={busy === "play"}>
                          {busy === "play"
                            ? "Saving..."
                            : playEditId === null
                              ? "Save play"
                              : "Update play"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setPlayEditId(null)
                            setPlayForm(EMPTY_PLAY_FORM)
                            setParseWarnings([])
                            setParseUrl("")
                          }}
                        >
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
                      Edit existing entries if a title parse was incomplete or
                      you need to correct a finish date.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3">
                    {plays.map((play) => (
                      <button
                        key={play.id}
                        type="button"
                        className="rounded-[1.5rem] border border-border/70 bg-background/55 p-4 text-left transition hover:bg-background/80"
                        onClick={() => {
                          setPlayEditId(play.id)
                          setParseUrl(play.bilibiliUrl)
                          setParseWarnings([])
                          setPlayForm({
                            pieceId: play.pieceId,
                            bilibiliUrl: play.bilibiliUrl,
                            rawTitle: play.rawTitle,
                            parsedTier: play.parsedTier,
                            parsedPieceTitle: play.parsedPieceTitle ?? "",
                            parsedComposer: play.parsedComposer ?? "",
                            publishedAt: play.publishedAt,
                            finishedAt: play.finishedAt,
                            notes: play.notes ?? "",
                          })
                        }}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="font-semibold">{play.pieceTitle}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatDate(play.finishedAt)} · {play.composer}
                            </p>
                          </div>
                          <Badge>{`T${play.tier}`}</Badge>
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  )
}

export function App() {
  const pathname = window.location.pathname
  return pathname.startsWith("/admin") ? <AdminPage /> : <PublicHome />
}
