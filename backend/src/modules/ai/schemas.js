export const examSchema = {
  type: "object", additionalProperties: false,
  required: ["ehExameMedico", "confianca", "motivo", "criteriosAtendidos", "tipoExame", "categoria", "biomarcadores"],
  properties: {
    ehExameMedico: { type: "boolean" }, confianca: { type: "number", minimum: 0, maximum: 1 },
    motivo: { type: "string" }, criteriosAtendidos: { type: "array", items: { type: "string" } },
    tipoExame: { type: "string" }, categoria: { type: "string", enum: ["Laboratoriais", "Moleculares", "Imagem", "Outro"] },
    biomarcadores: {
      type: "array", items: {
        type: "object", additionalProperties: false,
        required: ["nome", "valor", "unidade", "referencia", "status"],
        properties: {
          nome: { type: "string" }, valor: { type: "string" }, unidade: { type: "string" }, referencia: { type: "string" },
          status: { type: "string", enum: ["NORMAL", "ABAIXO", "ACIMA", "IDENTIFICADO"] }
        }
      }
    }
  }
};

export const learningSchema = {
  type: "object", additionalProperties: false,
  required: ["resumo", "fatores", "confianca"],
  properties: { resumo: { type: "string" }, fatores: { type: "array", items: { type: "string" } }, confianca: { type: "string" } }
};
