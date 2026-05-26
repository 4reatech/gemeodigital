import { assertFiniteNumber } from "../utils/math.js";

export function calcSTC(therapies, interactionGamma = {}) {
  if (!Array.isArray(therapies) || therapies.length === 0) throw new Error("therapies must be a non-empty array");
  return therapies.reduce((total, therapy, i) => {
    const weight = therapy.weight ?? 1;
    const toxicity = therapy.toxicity ?? 0;
    assertFiniteNumber(weight, `therapies[${i}].weight`);
    assertFiniteNumber(toxicity, `therapies[${i}].toxicity`);
    const amplification = therapies.reduce((sum, other, j) => {
      if (i === j) return sum;
      const gamma = interactionGamma[`${therapy.id}:${other.id}`] ?? interactionGamma[`${i}:${j}`] ?? 0;
      assertFiniteNumber(gamma, `gamma.${i}.${j}`);
      return sum + gamma * (other.toxicity ?? 0);
    }, 0);
    return total + weight * toxicity * (1 + amplification);
  }, 0);
}
