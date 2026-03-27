import { describe, expect, test } from "bun:test"
import { Installation } from "../../src/installation"

describe("installation", () => {
  test("returns current version in offline mode", async () => {
    expect(await Installation.latest()).toBe(Installation.VERSION)
  })

  test("method returns unknown in offline mode", async () => {
    expect(await Installation.method()).toBe("unknown")
  })

  test("upgrade throws error in offline mode", async () => {
    expect(async () => {
      await Installation.upgrade("unknown", "1.0.0")
    }).toThrow("Upgrade is disabled in offline mode")
  })
})
