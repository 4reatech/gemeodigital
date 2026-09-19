import { describe, expect, jest, test } from "@jest/globals";
import { isPublicDemoAccount, publicDemoGuard } from "../../src/middleware/publicDemoGuard.js";

function runGuard({ method, path, email = "medico1@gemeodigital.local" }) {
  const next = jest.fn();
  publicDemoGuard({ method, path, user: { email } }, {}, next);
  return next.mock.calls[0]?.[0];
}

describe("public demo account guard", () => {
  test("identifies only the published demonstration account", () => {
    expect(isPublicDemoAccount({ email: "MEDICO1@GEMEODIGITAL.LOCAL" })).toBe(true);
    expect(isPublicDemoAccount({ email: "medico2@gemeodigital.local" })).toBe(false);
  });

  test.each(["GET", "HEAD", "OPTIONS"])("allows %s requests", (method) => {
    expect(runGuard({ method, path: "/patients" })).toBeUndefined();
  });

  test("allows simulations and report generation", () => {
    expect(runGuard({ method: "POST", path: "/patients/89ad0a8c-1126-4365-aa8a-63f2e53ab111/simulation/run" })).toBeUndefined();
    expect(runGuard({ method: "POST", path: "/reports" })).toBeUndefined();
  });

  test.each([
    ["POST", "/patients"],
    ["PATCH", "/patients/89ad0a8c-1126-4365-aa8a-63f2e53ab111"],
    ["DELETE", "/patients/89ad0a8c-1126-4365-aa8a-63f2e53ab111/documents/123"]
  ])("blocks %s %s", (method, path) => {
    const error = runGuard({ method, path });
    expect(error).toMatchObject({ status: 403, code: "PUBLIC_DEMO_RESTRICTED" });
  });

  test("does not restrict private medical accounts", () => {
    expect(runGuard({ method: "DELETE", path: "/patients/123", email: "medico2@gemeodigital.local" })).toBeUndefined();
  });
});
