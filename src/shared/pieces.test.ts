import { describe, expect, it } from "vitest"
import { normalizePieceText, toIsoOrNull } from "./pieces"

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

