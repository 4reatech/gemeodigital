import logger from "../../config/logger.js";
import { env } from "../../config/env.js";

const CURRENT_SYSTEM_PROMPT = `Você e um oncologista clínico analisando um relatório de simulação computacional de tumor.
Responda em português. Seja direto e clínico. Máximo 180 palavras.

Gere exatamente 4 paragrafos curtos com os titulos:
[ESTADO ATUAL] O que os dados revelam sobre o paciente agora.
[IMPACTO DO TRATAMENTO] O que o modelo projeta com o tratamento aplicado vs sem tratamento.
[ATENCAO CLINICA] Qual o maior risco ou alerta que o médico deve monitorar.
[PROXIMO PASSO] O exame ou avaliação mais importante nas próximas semanas.

Use os números calculados. Não invente dados. Linguagem de nota médica, não de IA.`;

const TREATMENT_SYSTEM_PROMPT = CURRENT_SYSTEM_PROMPT;

export async function generateDigitalTwinNarrative(payload, { withTreatment = false } = {}) {
  const system = withTreatment ? TREATMENT_SYSTEM_PROMPT : CURRENT_SYSTEM_PROMPT;
  const trimmedPayload = JSON.stringify(payload, null, 2).slice(0, 12000);
  const prompt = `${system}\n\nPayload calculado:\n${trimmedPayload}`;

  const ollama = await tryOllama(prompt);
  if (ollama) return ollama;

  return {
    text: fallbackNarrative(payload, withTreatment),
    provider: "calculo_local",
    generated_at: new Date().toISOString()
  };
}

async function tryOllama(prompt) {
  if (!env.OLLAMA_BASE_URL || !env.OLLAMA_MODEL) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.max(Number(env.OLLAMA_TIMEOUT_MS || 0), 30000));
  try {
    const response = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        stream: false,
        prompt,
        options: { temperature: 0.1 }
      })
    });
    if (!response.ok) return null;
    const body = await response.json();
    const text = String(body.response || "").trim();
    if (!text) return null;
    return { text: text.slice(0, 1800), provider: "ollama", model: env.OLLAMA_MODEL, generated_at: new Date().toISOString() };
  } catch (error) {
    logger.warn("Local AI digital twin narrative unavailable", { message: error.message });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function fallbackNarrative(payload, withTreatment) {
  const metrics = payload?.metrics || {};
  const parameters = payload?.parameters || {};
  const trends = [];
  if (metrics.nlr?.value != null) trends.push(`NLR ${Number(metrics.nlr.value).toFixed(2)}`);
  if (metrics.iamt?.value != null) trends.push(`IAMT ${Number(metrics.iamt.value).toFixed(2)}`);
  if (parameters.r?.value != null) trends.push(`r ${Number(parameters.r.value).toFixed(4)}/dia`);
  const base = trends.length
    ? `Os calculos disponíveis mostram ${trends.join(", ")}.`
    : "Os dados calculados ainda sao insuficientes para uma interpretação ampla.";
  if (withTreatment && payload?.treatmentProjection?.selected?.length) {
    const names = payload.treatmentProjection.selected.map((item) => item.name).join(", ");
    return `${base} A simulação com ${names} sugere revisar a curva tumoral projetada e toxicidades calculadas antes da decisão clínica. O próximo exame deve priorizar confirmar volume tumoral, hemograma, função hepática e renal conforme o protocolo aplicado.`;
  }
  return `${base} A leitura deve ser usada como apoio a decisão. O próximo exame deve priorizar os parâmetros ainda estimados e confirmar tendência por imagem, hemograma e marcadores metabólicos.`;
}
