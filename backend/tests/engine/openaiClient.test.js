import { jest } from "@jest/globals";
import { checkOpenAI, generateOpenAI } from "../../src/services/openaiClient.js";

const apiKey = "sk-synthetic-test-key-not-valid-for-api";
const model = "gpt-5-mini-2025-08-07";
const message = (text) => ({ type: "message", content: [{ type: "output_text", text }] });
const completed = (text) => ({ status: "completed", id: "resp_synthetic", model, output: [{ type: "reasoning" }, message(text)], usage: { input_tokens: 100, output_tokens: 30, total_tokens: 130 } });
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

describe("OpenAI transport", () => {
  test("uses Responses, strict JSON, bounded output and no remote persistence", async () => {
    const fetchImpl = jest.fn(async () => reply(completed('{"value":0}')));
    const schema = { type: "object", additionalProperties: false, required: ["value"], properties: { value: { type: "number" } } };
    const result = await generateOpenAI({ apiKey, model, fetchImpl, instructions: "Synthetic test", input: "Zero", schema });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(init.body)).toMatchObject({ model, store: false, max_output_tokens: 4096, text: { format: { strict: true, schema } } });
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(result.data).toEqual({ value: 0 });
    expect(result.usage.total_tokens).toBe(130);
    expect(JSON.stringify(result)).not.toContain(apiKey);
  });

  test.each([
    [401, {}, "AI_AUTH"], [429, { error: { code: "insufficient_quota" } }, "AI_QUOTA"],
    [429, {}, "AI_RATE_LIMIT"], [404, {}, "AI_MODEL_ACCESS"], [503, {}, "AI_UNAVAILABLE"]
  ])("maps %s without exposing provider error contents or repeating paid requests", async (status, payload, code) => {
    const fetchImpl = jest.fn(async () => reply({ ...payload, secret: apiKey }, status));
    await expect(generateOpenAI({ apiKey, model, fetchImpl, input: "Synthetic" })).rejects.toMatchObject({ code });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test.each([
    [{ ...completed("partial"), status: "incomplete" }, "AI_INCOMPLETE"],
    [{ ...completed(""), output: [{ type: "message", content: [{ type: "refusal", refusal: "no" }] }] }, "AI_REFUSAL"],
    [completed(""), "AI_EMPTY"]
  ])("rejects incomplete, refused and empty output", async (payload, code) => {
    await expect(generateOpenAI({ apiKey, model, fetchImpl: async () => reply(payload) })).rejects.toMatchObject({ code });
  });

  test("rejects invalid JSON and missing credentials", async () => {
    await expect(generateOpenAI({ apiKey, model, schema: {}, fetchImpl: async () => reply(completed("not JSON")) })).rejects.toMatchObject({ code: "AI_INVALID_JSON" });
    const fetchImpl = jest.fn();
    await expect(generateOpenAI({ apiKey: "", model, fetchImpl })).rejects.toMatchObject({ code: "AI_KEY_MISSING" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("maps timeouts and network failures without leaking secrets", async () => {
    await expect(generateOpenAI({ apiKey, model, fetchImpl: async () => { throw new DOMException("Synthetic timeout", "TimeoutError"); } })).rejects.toMatchObject({ code: "AI_TIMEOUT" });
    await expect(generateOpenAI({ apiKey, model, fetchImpl: async () => { throw new Error(apiKey); } })).rejects.toMatchObject({ code: "AI_NETWORK", message: expect.not.stringContaining(apiKey) });
  });

  test("connection check sends no clinical content and generates no tokens", async () => {
    const fetchImpl = jest.fn(async () => reply({ id: model }));
    await checkOpenAI({ apiKey, model, fetchImpl });
    expect(fetchImpl.mock.calls[0][0]).toBe(`https://api.openai.com/v1/models/${model}`);
    expect(fetchImpl.mock.calls[0][1].method).toBe("GET");
    expect(fetchImpl.mock.calls[0][1].body).toBeUndefined();
  });
});
