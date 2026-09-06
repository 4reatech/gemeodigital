import { jest } from "@jest/globals";
import { ensureUuidGenerator } from "../../src/config/uuidGenerator.js";

describe("ensureUuidGenerator", () => {
  test("uses pgcrypto when the extension can be prepared", async () => {
    const database = { raw: jest.fn().mockResolvedValue({}) };

    await expect(ensureUuidGenerator(database)).resolves.toEqual({ mode: "pgcrypto" });
    expect(database.raw).toHaveBeenCalledTimes(3);
    expect(database.raw.mock.calls[2][0]).toBe("SELECT gen_random_uuid()");
  });

  test("uses PostgreSQL's built-in UUID function when extensions are restricted", async () => {
    const extensionError = Object.assign(new Error("extension is not allow-listed"), { code: "0A000" });
    const database = {
      raw: jest.fn()
        .mockRejectedValueOnce(extensionError)
        .mockResolvedValueOnce({ rows: [{ gen_random_uuid: "test-uuid" }] })
    };

    await expect(ensureUuidGenerator(database)).resolves.toEqual({
      mode: "built-in",
      extensionErrorCode: "0A000"
    });
    expect(database.raw).toHaveBeenLastCalledWith("SELECT gen_random_uuid()");
  });

  test("keeps the original setup error when no UUID generator is available", async () => {
    const extensionError = new Error("extension setup failed");
    const database = {
      raw: jest.fn()
        .mockRejectedValueOnce(extensionError)
        .mockRejectedValueOnce(new Error("function is unavailable"))
    };

    await expect(ensureUuidGenerator(database)).rejects.toBe(extensionError);
  });
});
