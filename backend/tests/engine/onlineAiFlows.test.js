import { jest } from "@jest/globals";
import { env } from "../../src/config/env.js";
import { classificarExameMedico } from "../../src/modules/documents/medicalExamClassifier.js";
import { generateDigitalTwinNarrative } from "../../src/modules/simulation/aiNarrative.js";
import { getAiStatus } from "../../src/modules/ai/service.js";

const original = { ...env };
const exam = { file_name: "SYNTHETIC.txt", mime_type: "text/plain", extracted_text: "HEMOGRAMA COMPLETO\nHemoglobina 12 g/dL. Referência 12-16 g/dL." };
const result = { ehExameMedico: true, confianca: 0.8, motivo: "Hemograma sintético", criteriosAtendidos: [], tipoExame: "Hemograma completo", categoria: "Laboratoriais", biomarcadores: [{ nome: "Hemoglobina", valor: "12", unidade: "g/dL", referencia: "12-16", status: "NORMAL" }] };
function mockResponse(data) {
  return { ok: true, json: async () => ({ status: "completed", model: "gpt-5-mini-2025-08-07", id: "resp_test", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(data) }] }] }) };
}

beforeEach(() => {
  Object.assign(env, { NODE_ENV: "development", ALLOW_EXTERNAL_AI: true, OPENAI_API_KEY: "sk-synthetic-test-key-not-valid-for-api" });
});
afterEach(() => { Object.assign(env, original); jest.restoreAllMocks(); });

test("classifier retains values, units and AI provenance", async () => {
  const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse(result));
  const output = await classificarExameMedico(exam);
  expect(output.agente).toBe("openai");
  expect(output.biomarcadores[0]).toMatchObject({ valor: "12", unidade: "g/dL" });
  expect(output.ai).toMatchObject({ response_id: "resp_test", status: "completed" });
  expect(fetch.mock.calls[0][0]).toContain("api.openai.com");
});

test("online classification remains subject to supported-exam guardrails", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse({ ...result, tipoExame: "Contrato", categoria: "Outro", biomarcadores: [] }));
  const output = await classificarExameMedico({ ...exam, extracted_text: "Contrato sintético sem conteúdo clínico" });
  expect(output.ehExameMedico).toBe(false);
});

test("external processing disabled never makes a network request", async () => {
  env.ALLOW_EXTERNAL_AI = false;
  const fetch = jest.spyOn(globalThis, "fetch");
  const output = await classificarExameMedico(exam);
  const narrative = await generateDigitalTwinNarrative({ metrics: { nlr: { value: 2 } } });
  expect(fetch).not.toHaveBeenCalled();
  expect(output.ai.status).toBe("unavailable");
  expect(narrative.provider).toBe("calculo_local");
});

test("quota failure returns explicitly local extraction and an actionable status", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, status: 429, json: async () => ({ error: { code: "insufficient_quota" } }) });
  const output = await classificarExameMedico(exam);
  expect(output.agente).not.toBe("openai");
  expect(output.ai.message).toContain("Saldo");
  const narrative = await generateDigitalTwinNarrative({ metrics: {} });
  expect(narrative.ai_error.code).toBe("AI_QUOTA");
  expect(JSON.stringify(getAiStatus())).not.toContain(env.OPENAI_API_KEY);
});
