import { describe, expect, it } from "vitest"
import { parseBilibiliTitle } from "./bilibili"

describe("parseBilibiliTitle", () => {
  it("extracts tier, piece title, and composer from the expected format", () => {
    expect(parseBilibiliTitle("[T2] Gymnopédie No.1 - Satie")).toEqual({
      rawTitle: "[T2] Gymnopédie No.1 - Satie",
      parsedPieceTitle: "Gymnopédie No.1",
      parsedComposer: "Satie",
      parsedTier: 2,
    })
  })

  it("returns partial nulls when the title does not match the format", () => {
    expect(parseBilibiliTitle("Gymnopédie No.1")).toEqual({
      rawTitle: "Gymnopédie No.1",
      parsedPieceTitle: null,
      parsedComposer: null,
      parsedTier: null,
    })
  })
})

