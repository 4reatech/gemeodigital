import { classificarExameMedico } from "./medicalExamClassifier.js";

export async function classifyMedicalExam(req, res, next) {
  try {
    const classificacao = await classificarExameMedico(req.body);
    res.json({ data: classificacao });
  } catch (erro) {
    next(erro);
  }
}
