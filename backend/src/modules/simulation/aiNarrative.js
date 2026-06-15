import { env } from "../../config/env.js";
import logger from "../../config/logger.js";

const CURRENT_SYSTEM_PROMPT = `Voce e um oncologista clinico especialista em biologia matematica de tumores.
Receba os dados calculados do Gemeo Digital de um paciente e gere uma interpretacao clinica em portugues, em linguagem medica direta, sem jargao matematico. Maximo de 200 palavras. Inclua:
1) O que os dados revelam sobre o estado atual do paciente
2) A tendencia principal (melhora, estabilidade, piora) e por que
3) O que mais merece atencao clinica neste momento
4) O que o proximo exame deve priorizar verificar
Use apenas o que foi calculado. Nao inferira dados ausentes. Nao use linguagem de IA. Escreva como um colega medico escreveria em uma nota clinica de interconsulta.`;

const TREATMENT_SYSTEM_PROMPT = `Voce e um oncologista clinico. O Gemeo Digital de um paciente foi recalculado apos a adicao de um novo protocolo terapeutico. Compare o estado anterior com o projetado apos o tratamento. Gere uma analise clinica em ate 250 palavras com:
1) Como o tratamento modifica a trajetoria tumoral projetada
2) O que o modelo indica sobre probabilidade de resposta, baseado em r, delta e Bliss
3) Quais toxicidades o modelo projeta e quando elas provavelmente aparecerao
4) Qual o limiar de exame que, se cruzado, indicara que o tratamento esta funcionando
5) Recomendacao sobre frequencia de reavaliacao para este protocolo
Use apenas o que foi calculado. Nao inferira dados ausentes. Use linguagem de apoio a decisao, sem ordem imperativa.`;

export async function generateDigitalTwinNarrative(payload, { withTreatment = false } = {}) {
  const system = withTreatment ? TREATMENT_SYSTEM_PROMPT : CURRENT_SYSTEM_PROMPT;
  const trimmedPayload = JSON.stringify(payload, null, 2).slice(0, 12000);
  const prompt = `${system}\n\nPayload calculado:\n${trimmedPayload}`;

  const anthropic = await tryAnthropic(prompt, system);
  if (anthropic) return anthropic;

  const ollama = await tryOllama(prompt);
  if (ollama) return ollama;

  return {
    text: fallbackNarrative(payload, withTreatment),
    provider: "calculo_local",
    generated_at: new Date().toISOString()
  };
}

async function tryAnthropic(prompt, system) {
  if (!env.ANTHROPIC_API_KEY) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OLLAMA_TIMEOUT_MS);
  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 700,
        temperature: 0.1,
        system,
        messages: [{ role: "user", content: prompt }]
      })
    });
    if (!response.ok) return null;
    const body = await response.json();
    const text = (body.content || [])
      .map((part) => part?.text || "")
      .join("\n")
      .trim();
    if (!text) return null;
    return { text: text.slice(0, 1800), provider: "anthropic", model: env.ANTHROPIC_MODEL, generated_at: new Date().toISOString() };
  } catch (error) {
    logger.warn("Anthropic narrative unavailable", { message: error.message });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function tryOllama(prompt) {
  if (!env.OLLAMA_BASE_URL || !env.OLLAMA_MODEL) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OLLAMA_TIMEOUT_MS);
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
    ? `Os calculos disponiveis mostram ${trends.join(", ")}.`
    : "Os dados calculados ainda sao insuficientes para uma interpretacao ampla.";
  if (withTreatment && payload?.treatmentProjection?.selected?.length) {
    const names = payload.treatmentProjection.selected.map((item) => item.name).join(", ");
    return `${base} A simulacao com ${names} sugere revisar a curva tumoral projetada e toxicidades calculadas antes da decisao clinica. O proximo exame deve priorizar confirmar volume tumoral, hemograma, funcao hepatica e renal conforme o protocolo aplicado.`;
  }
  return `${base} A leitura deve ser usada como apoio a decisao. O proximo exame deve priorizar os parametros ainda estimados e confirmar tendencia por imagem, hemograma e marcadores metabolicos.`;
}
