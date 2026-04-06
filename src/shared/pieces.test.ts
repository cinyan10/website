import { describe, expect, it } from "vitest"
import { normalizeBilibiliUrl, normalizePieceText, toIsoOrNull } from "./pieces"

describe("normalizePieceText", () => {
  it("removes punctuation and diacritics for matching", () => {
    expect(normalizePieceText("Gymnopédie No. 1 - Satie")).toBe(
      "gymnopedie-no-1-satie",
    )
  })
})

describe("toIsoOrNull", () => {
  it("supports ISO timestamps", () => {
    expect(toIsoOrNull("2026-04-06T14:20:00Z")).toBe("2026-04-06T14:20:00.000Z")
  })

  it("supports unix seconds from page metadata", () => {
    expect(toIsoOrNull("1777777777")).toBe("2026-05-03T03:09:37.000Z")
  })
})

describe("normalizeBilibiliUrl", () => {
  it("removes bilibili query params and keeps the canonical BV path", () => {
    expect(
      normalizeBilibiliUrl(
        "https://www.bilibili.com/video/BV1wfPgztEAQ/?spm_id_from=333.1387.collection.video_card.click",
      ),
    ).toBe("https://www.bilibili.com/video/BV1wfPgztEAQ/")
  })
})
