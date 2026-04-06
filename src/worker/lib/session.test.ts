import { describe, expect, it } from "vitest"
import { createSessionCookie, readSession } from "./session"

describe("session cookies", () => {
  it("round-trips a signed session payload", async () => {
    const request = new Request("https://example.com/admin")
    const setCookie = await createSessionCookie(request, "secret", {
      steamId: "76561199022242128",
      displayName: "Cinyan10",
      avatarUrl: null,
    })

    const cookie = setCookie.split(";")[0]
    const session = await readSession(
      new Request("https://example.com/admin", {
        headers: {
          cookie,
        },
      }),
      "secret",
    )

    expect(session?.steamId).toBe("76561199022242128")
    expect(session?.displayName).toBe("Cinyan10")
  })
})
