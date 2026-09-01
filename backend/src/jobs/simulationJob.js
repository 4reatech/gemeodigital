import cron from "node-cron";
import db from "../config/db.js";
import logger from "../config/logger.js";
import { probabilityFailure72h } from "../engine/alerts.js";
import { pseudoProgressionSystemDerivatives } from "../engine/odes.js";
import { rk4Step } from "../engine/rk4.js";
import { persistSimulation, stateParams } from "../modules/simulation/service.js";

export function startSimulationJob() {
  return cron.schedule("0 */6 * * *", () => runSyntheticPropagation().catch((error) => logger.error("simulation job failed", { error: error.message })));
}

export async function runSyntheticPropagation() {
  const patients = await db("patients").where({ is_active: true });
  for (const patient of patients) {
    const state = await db("patient_state").where({ patient_id: patient.id }).first();
    if (!state) continue;
    const params = stateParams(state);
    const currentState = normalizePseudoState(state.state_vector);
    const nextState = rk4Step(pseudoProgressionSystemDerivatives, 0, currentState, 0.25, params);
    await db("patient_state").where({ patient_id: patient.id }).update({
      state_vector: JSON.stringify(nextState),
      state_components: JSON.stringify({
        viableTumor: nextState[0],
        inflammatoryMass: nextState[1],
        immuneActivity: nextState[2],
        observedVolume: nextState[0] + nextState[1]
      }),
      model_version: "tumor_immune_pseudo_progression_v1",
      last_propagated_at: db.fn.now(),
      updated_at: db.fn.now()
    });
    const latest = await db("simulation_trajectories").where({ patient_id: patient.id, is_latest: true }).first();
    const simulation = latest || (await persistSimulation(patient.id, { ...state, state_vector: nextState }));
    const trajectories = (simulation.trajectory_data || []).map((point) => [{ t: point.t, C: point.c_p90 }]);
    const pFailure = trajectories.length ? probabilityFailure72h(trajectories, params.K * 0.9) : 0;
    if (pFailure >= 0.35) {
      const exists = await db("alerts").where({ patient_id: patient.id, level: 3, is_resolved: false, trigger_type: "synthetic_projection" }).first();
      if (!exists) {
        await db("alerts").insert({
          patient_id: patient.id,
          doctor_id: patient.doctor_id,
          level: 3,
          trigger_type: "synthetic_projection",
          trigger_data: JSON.stringify({ pFailure72h: pFailure }),
          clinical_context: "Alerta nível 3: propagacao sintetica projeta risco de falência em 72h."
        });
      }
    }
  }
}

function normalizePseudoState(value) {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (Array.isArray(parsed) && parsed.length >= 3) return parsed.slice(0, 3).map((item) => Number(item) || 0);
  const observedVolume = Math.max(0.1, Number(parsed?.[0] ?? 100));
  const immune = Math.max(5, Number(parsed?.[1] ?? 80));
  const inflammatory = observedVolume * 0.08;
  return [Math.max(0.1, observedVolume - inflammatory), inflammatory, immune];
}
