const API_ROOT = "https://api.openai.com/v1";

export class AiError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AiError";
    this.code = code;
  }
}

export function validateApiKey(value) {
  const key = typeof value === "string" ? value.trim() : "";
  if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(key)) {
    throw new AiError("AI_KEY_MISSING", "Configure uma chave válida da API da OpenAI.");
  }
  return key;
}

async function request(pathname, { apiKey, timeoutMs = 60000, fetchImpl = globalThis.fetch, body }) {
  const key = validateApiKey(apiKey);
  try {
    const response = await fetchImpl(`${API_ROOT}${pathname}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401) throw new AiError("AI_AUTH", "A OpenAI recusou a chave. Verifique se ela está ativa.");
      if (data?.error?.code === "insufficient_quota") throw new AiError("AI_QUOTA", "Saldo ou cota da OpenAI insuficiente. Confira a cobrança da API.");
      if (response.status === 429) throw new AiError("AI_RATE_LIMIT", "Limite de uso da OpenAI atingido. Aguarde antes de tentar novamente.");
      if ([403, 404].includes(response.status)) throw new AiError("AI_MODEL_ACCESS", "A conta não tem acesso ao modelo configurado na OpenAI.");
      throw new AiError("AI_UNAVAILABLE", "A OpenAI não concluiu a solicitação. Tente novamente mais tarde.");
    }
    if (!data) throw new AiError("AI_INVALID_RESPONSE", "A OpenAI retornou uma resposta inválida.");
    return data;
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (["TimeoutError", "AbortError"].includes(error?.name)) {
      throw new AiError("AI_TIMEOUT", "O tempo de resposta da OpenAI foi excedido. Tente novamente.");
    }
    // Nunca propagar corpos de erro, prompts ou credenciais do provedor aos logs.
    throw new AiError("AI_NETWORK", "Não foi possível conectar à OpenAI. Verifique a conexão com a internet.");
  }
}

export async function checkOpenAI(options) {
  await request(`/models/${encodeURIComponent(options.model)}`, { ...options, timeoutMs: 10000 });
  return { provider: "openai", model: options.model, checkedAt: new Date().toISOString() };
}

export async function generateOpenAI({ instructions, input, schema, schemaName = "result", maxOutputTokens = 4096, ...options }) {
  const body = await request("/responses", {
    ...options,
    body: {
      model: options.model,
      instructions,
      input,
      store: false,
      reasoning: { effort: "low" },
      max_output_tokens: maxOutputTokens,
      ...(schema ? { text: { format: { type: "json_schema", name: schemaName, strict: true, schema } } } : {})
    }
  });
  const content = (body.output || []).filter((item) => item.type === "message").flatMap((item) => item.content || []);
  if (content.some((item) => item.type === "refusal")) throw new AiError("AI_REFUSAL", "A OpenAI não pôde processar este conteúdo. Revise os dados manualmente.");
  if (body.status !== "completed") throw new AiError("AI_INCOMPLETE", "A resposta da IA ficou incompleta. Nenhum resultado parcial foi utilizado.");
  const text = content.filter((item) => item.type === "output_text").map((item) => item.text).join("\n").trim();
  if (!text) throw new AiError("AI_EMPTY", "A OpenAI não retornou conteúdo utilizável.");
  let data;
  if (schema) {
    try { data = JSON.parse(text); } catch { throw new AiError("AI_INVALID_JSON", "A IA retornou dados fora do formato esperado."); }
  }
  return {
    text, data, provider: "openai", model: body.model || options.model,
    response_id: body.id, generated_at: new Date().toISOString(),
    usage: {
      input_tokens: body.usage?.input_tokens ?? 0,
      output_tokens: body.usage?.output_tokens ?? 0,
      total_tokens: body.usage?.total_tokens ?? 0
    }
  };
}
