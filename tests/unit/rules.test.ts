import { describe, expect, it } from "vitest";
import { adminUrl, checkIssuer, parseInvite, roleOf, safePath } from "@/lib/rules";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

describe("roleOf", () => {
  it("reads the role from the groups", () => {
    expect(roleOf(["read"])).toBe("read");
    expect(roleOf(["admin"])).toBe("admin");
    expect(roleOf(["read", "admin"])).toBe("admin");
    expect(roleOf(["something-else"])).toBeNull();
    expect(roleOf([])).toBeNull();
  });
});

describe("safePath", () => {
  it("keeps a path inside this site", () => {
    expect(safePath("/people?x=1")).toBe("/people?x=1");
  });

  it("replaces anything that could send the user to another site", () => {
    const bad = [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "//[",
      "people",
      "",
      null,
      undefined,
    ];
    for (const value of bad) expect(safePath(value)).toBe("/overview");
  });
});

describe("checkIssuer", () => {
  it("allows https anywhere and http on this machine", () => {
    expect(checkIssuer("https://sso.example.com/realms/aegis").hostname).toBe("sso.example.com");
    expect(checkIssuer("http://localhost:8080/realms/aegis").port).toBe("8080");
  });

  it("refuses plain http to another machine", () => {
    expect(() => checkIssuer("http://sso.example.com/realms/aegis")).toThrow("https");
  });
});

describe("adminUrl", () => {
  it("finds Keycloak's admin address for the realm", () => {
    expect(adminUrl("http://localhost:8080/realms/aegis")).toBe("http://localhost:8080/admin/realms/aegis");
    expect(adminUrl("https://sso.example.com/auth/realms/aegis/")).toBe(
      "https://sso.example.com/auth/admin/realms/aegis",
    );
  });

  it("says so when the issuer is not a Keycloak realm", () => {
    expect(() => adminUrl("https://example.okta.com/oauth2/default")).toThrow("not a Keycloak realm");
  });
});

describe("parseInvite", () => {
  const good = { email: " Asha@Example.com ", firstName: "Asha", lastName: "Rao", role: "admin" };

  it("cleans a good form", () => {
    expect(parseInvite(form(good))).toEqual({
      email: "asha@example.com",
      firstName: "Asha",
      lastName: "Rao",
      role: "admin",
    });
  });

  it("says what to fix", () => {
    expect(parseInvite(form({ ...good, email: "asha" }))).toContain("email");
    expect(parseInvite(form({ ...good, lastName: " " }))).toContain("name");
    expect(parseInvite(form({ ...good, role: "owner" }))).toContain("admin or read");
  });
});
