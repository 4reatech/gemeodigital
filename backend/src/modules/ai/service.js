import { env } from "../../config/env.js";
import logger from "../../config/logger.js";
import { AiError, checkOpenAI, generateOpenAI } from "../../services/openaiClient.js";

let lastResult = null;

export function getAiStatus() {
  const enabled = env.ALLOW_EXTERNAL_AI && env.NODE_ENV !== "test";
  const configured = Boolean(env.OPENAI_API_KEY);
  return {
    provider: "openai", model: env.OPENAI_MODEL, configured, enabled,
    state: !configured ? "not_configured" : !enabled ? "disabled" : lastResult?.state || "not_checked",
    message: !configured ? "Chave da OpenAI não configurada." : !enabled ? "Envio para IA online desativado." : lastResult?.message || "Configuração presente. Teste a conexão.",
    checkedAt: lastResult?.checkedAt || null,
    lastUsage: lastResult?.usage || null
  };
}

function options() {
  const status = getAiStatus();
  if (!status.enabled) throw new AiError("AI_DISABLED", "IA online desativada. Ative o envio para a OpenAI nas configurações.");
  if (!status.configured) throw new AiError("AI_KEY_MISSING", "Chave da OpenAI não configurada.");
  return { apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL, timeoutMs: env.OPENAI_TIMEOUT_MS };
}

export async function generateAi(input) {
  try {
    const providerOptions = options();
    const requestedTimeout = Number(input.timeoutMs);
    const timeoutMs = Number.isFinite(requestedTimeout)
      ? Math.min(providerOptions.timeoutMs, Math.max(1000, requestedTimeout))
      : providerOptions.timeoutMs;
    const result = await generateOpenAI({ ...input, ...providerOptions, timeoutMs });
    lastResult = { state: "ready", message: "OpenAI disponível.", checkedAt: result.generated_at, usage: result.usage };
    logger.info("AI request completed", { task: input.schemaName || "narrative", provider: result.provider, model: result.model, response_id: result.response_id, usage: result.usage });
    return result;
  } catch (error) {
    lastResult = { state: "error", message: error.message, checkedAt: new Date().toISOString() };
    throw error;
  }
}

export async function testAiConnection() {
  try {
    const result = await checkOpenAI(options());
    lastResult = { state: "ready", message: "Chave e acesso ao modelo verificados. O saldo será verificado pela OpenAI em cada geração.", checkedAt: result.checkedAt };
  } catch (error) {
    lastResult = { state: "error", message: error.message, checkedAt: new Date().toISOString() };
  }
  return getAiStatus();
}
