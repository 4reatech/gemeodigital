import { deterministicTrajectory } from "../../engine/montecarlo.js";

const DEFAULT_KEYS = ["betaInflammation", "gammaInflammation", "r", "delta", "rho", "alpha"];

export function analyzeSensitivity({ initialState, params, horizonDays = 90, stepHours = 12, keys = DEFAULT_KEYS }) {
  const baseline = deterministicTrajectory({ initialState, params, horizonDays, stepHours });
  const baselineFinal = finalObservedVolume(baseline);
  const impacts = [];
  for (const key of keys) {
    const value = Number(params[key]);
    if (!Number.isFinite(value) || value === 0) continue;
    const up = { ...params, [key]: value * 1.1 };
    const down = { ...params, [key]: value * 0.9 };
    const upFinal = finalObservedVolume(deterministicTrajectory({ initialState, params: up, horizonDays, stepHours }));
    const downFinal = finalObservedVolume(deterministicTrajectory({ initialState, params: down, horizonDays, stepHours }));
    const impact = Math.abs(upFinal - downFinal) / Math.max(1, Math.abs(baselineFinal));
    impacts.push({ parameter: key, rawImpact: impact });
  }
  const total = impacts.reduce((sum, item) => sum + item.rawImpact, 0) || 1;
  const ranked = impacts
    .map((item) => ({
      parameter: item.parameter,
      influencePercent: Number(((item.rawImpact / total) * 100).toFixed(1)),
      method: "deterministic +/-10% local perturbation"
    }))
    .sort((a, b) => b.influencePercent - a.influencePercent);
  const top = ranked.slice(0, 8);
  const used = new Set(top.map((item) => item.parameter));
  const other = ranked.filter((item) => !used.has(item.parameter)).reduce((sum, item) => sum + item.influencePercent, 0);
  return {
    target: "observed_volume_final",
    horizonDays,
    baselineFinalVolume: Number(baselineFinal.toFixed(4)),
    ranked: other > 0 ? [...top, { parameter: "outros", influencePercent: Number(other.toFixed(1)), method: "residual grouped" }] : top,
    version: "sensitivity-local-v1.0.0"
  };
}

function finalObservedVolume(points) {
  const last = points.at(-1) || {};
  return Number(last.C ?? last.V ?? 0);
}
