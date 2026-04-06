import { describe, expect, it } from "vitest"
import { parseBilibiliTitle } from "./bilibili"

describe("parseBilibiliTitle", () => {
  it("extracts tier and piece title after removing bilibili suffix noise", () => {
    expect(
      parseBilibiliTitle("[T1] Minuet in G major_哔哩哔哩_bilibili"),
    ).toEqual({
      rawTitle: "[T1] Minuet in G major",
      parsedPieceTitle: "Minuet in G major",
      parsedComposer: null,
      parsedTier: 1,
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
