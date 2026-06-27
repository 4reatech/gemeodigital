import { classificarExameMedico, deveRejeitarUpload } from "../../src/modules/documents/medicalExamClassifier.js";

describe("medicalExamClassifier", () => {
  it("aceita laudo laboratorial típico", async () => {
    const resultado = await classificarExameMedico({
      fileName: "hemograma.pdf",
      mimeType: "application/pdf",
      extensao: "pdf",
      extractedText: "Paciente: Maria Silva. Hemograma completo. Hemoglobina 12.5 g/dL. Valor de referência 12-16. CRM 12345.",
    });
    expect(resultado.ehExameMedico).toBe(true);
    expect(deveRejeitarUpload(resultado)).toBe(false);
    expect(["heuristica_clinica_semantica", "ollama_local", "heuristica_clinica_leniente"]).toContain(resultado.agente);
    expect(resultado.biomarcadores.some((item) => item.nome === "Hemoglobina")).toBe(true);
  });

  it("rejeita documento claramente não clínico", async () => {
    const resultado = await classificarExameMedico({
      fileName: "contrato.pdf",
      mimeType: "application/pdf",
      extensao: "pdf",
      extractedText: "Contrato de locação residencial entre as partes sem menção médica.",
    });
    expect(deveRejeitarUpload(resultado)).toBe(true);
  });

  it("rejeita Word com texto clínico genérico sem exame suportado", async () => {
    const resultado = await classificarExameMedico({
      fileName: "relatório.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extensao: "docx",
      extractedText:
        "Paciente Maria Silva. Relatório interno para acompanhamento. Há mencao a consulta, diagnóstico e plano terapêutico, mas não traz resultado numérico, modalidade de imagem ou marcador molecular.",
    });

    expect(resultado.ehExameMedico).toBe(false);
    expect(resultado.tipoExame).toBe("Não identificado");
    expect(deveRejeitarUpload(resultado)).toBe(true);
  });

  it("normaliza payload snake_case recebido pelo endpoint", async () => {
    const resultado = await classificarExameMedico({
      file_name: "hemograma-imagem.png",
      mime_type: "image/png",
      extensao: "png",
      extracted_text: "HEMOGRAMA COMPLETO\nLeucócitos 7 500 /mm3 4.000 a 10.000\nPlaquetas 210000 /mm3 150.000 a 450.000",
    });

    expect(resultado.ehExameMedico).toBe(true);
    expect(resultado.tipoExame).toBe("Hemograma completo");
    expect(resultado.biomarcadores.map((item) => item.nome)).toEqual(expect.arrayContaining(["Leucócitos", "Plaquetas"]));
  });

  it("separa porcentual e valor absoluto em hemograma de imagem/OCR", async () => {
    const resultado = await classificarExameMedico({
      file_name: "hemograma-imagem.png",
      mime_type: "image/png",
      extensao: "png",
      extracted_text:
        "HEMOGRAMA COMPLETO\nHemoglobina 11,8g/dL 12,0 a 16,0\nLeucócitos 7 500/mm3 4 000 a 10 000\nNeutrófilos 62% 4 650/mm3 40 a 75 1 500 a 7 000\nLinfócitos 28% 2 100/mm3 20 a 45 1 000 a 4 800\nPlaquetas 210 000/mm3 150 000 a 450 000\nCRM 12345",
    });

    expect(resultado.ehExameMedico).toBe(true);
    expect(resultado.biomarcadores).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ nome: "Hemoglobina", valor: "11,8", status: "ABAIXO" }),
        expect.objectContaining({ nome: "Leucócitos", valor: "7.500", status: "NORMAL" }),
        expect.objectContaining({ nome: "Neutrófilos", valor: "62", unidade: "%" }),
        expect.objectContaining({ nome: "Neutrófilos (abs.)", valor: "4.650", referencia: "1.500 a 7.000" }),
        expect.objectContaining({ nome: "Linfócitos", valor: "28", unidade: "%" }),
        expect.objectContaining({ nome: "Linfócitos (abs.)", valor: "2.100", referencia: "1.000 a 4.800" }),
        expect.objectContaining({ nome: "Plaquetas", valor: "210.000", referencia: "150.000 a 450.000" }),
      ]),
    );
  });
});
