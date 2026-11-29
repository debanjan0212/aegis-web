import { describe, expect, it } from "vitest";
import { fromChunks, MAX_CHUNKS, seal, toChunks, unseal } from "@/lib/seal";

const secret = "a".repeat(40);

describe("seal and unseal", () => {
  it("returns what was sealed", async () => {
    const sealed = await seal({ sub: "u1", groups: ["admin"] }, secret, 60);
    expect(await unseal(sealed, secret)).toMatchObject({ sub: "u1", groups: ["admin"] });
  });

  it("hides the content", async () => {
    const sealed = await seal({ accessToken: "visible-marker" }, secret, 60);
    expect(sealed).not.toContain("visible-marker");
    expect(Buffer.from(sealed.split(".")[0], "base64url").toString()).toContain("A256GCM");
  });

  it("returns null for a value sealed with another secret, a changed value, an expired one, or nothing", async () => {
    const sealed = await seal({ sub: "u1" }, secret, 60);
    expect(await unseal(sealed, "b".repeat(40))).toBeNull();
    expect(await unseal(`${sealed.slice(0, -4)}AAAA`, secret)).toBeNull();
    expect(await unseal(await seal({ sub: "u1" }, secret, -10), secret)).toBeNull();
    expect(await unseal(undefined, secret)).toBeNull();
  });

  it("refuses a short secret", async () => {
    await expect(seal({}, "short", 60)).rejects.toThrow("SESSION_SECRET");
  });
});

describe("cookie chunks", () => {
  it("splits a long value and joins it again", () => {
    const value = "x".repeat(9000);
    const chunks = toChunks("s", value);
    expect(chunks.filter((chunk) => chunk.value).length).toBe(3);
    expect(chunks.every((chunk) => chunk.value.length <= 3800)).toBe(true);
    const jar = new Map(chunks.filter((chunk) => chunk.value).map((chunk) => [chunk.name, chunk.value]));
    expect(fromChunks("s", (name) => jar.get(name))).toBe(value);
  });

  it("returns empty chunks to delete, so an old longer value cannot leak into a new shorter one", () => {
    const jar = new Map(toChunks("s", "x".repeat(9000)).map((chunk) => [chunk.name, chunk.value]));
    for (const chunk of toChunks("s", "short")) {
      if (chunk.value) jar.set(chunk.name, chunk.value);
      else jar.delete(chunk.name);
    }
    expect(fromChunks("s", (name) => jar.get(name))).toBe("short");
    expect(toChunks("s", "short")).toHaveLength(MAX_CHUNKS);
  });

  it("refuses a value too large for the cookies", () => {
    expect(() => toChunks("s", "x".repeat(3800 * MAX_CHUNKS + 1))).toThrow("too large");
  });
});
