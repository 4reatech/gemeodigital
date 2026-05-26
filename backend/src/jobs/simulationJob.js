import cron from "node-cron";
import db from "../config/db.js";
import logger from "../config/logger.js";
import { probabilityFailure72h } from "../engine/alerts.js";
import { singleSystemDerivatives } from "../engine/odes.js";
import { rk4Step } from "../engine/rk4.js";
import { persistSimulation, stateParams } from "../modules/simulation/service.js";

export function startSimulationJob() {
  cron.schedule("0 */6 * * *", () => runSyntheticPropagation().catch((error) => logger.error("simulation job failed", { error: error.message })));
}

export async function runSyntheticPropagation() {
  const patients = await db("patients").where({ is_active: true });
  for (const patient of patients) {
    const state = await db("patient_state").where({ patient_id: patient.id }).first();
    if (!state) continue;
    const params = stateParams(state);
    const nextState = rk4Step(singleSystemDerivatives, 0, state.state_vector, 0.25, params);
    await db("patient_state").where({ patient_id: patient.id }).update({ state_vector: JSON.stringify(nextState), last_propagated_at: db.fn.now(), updated_at: db.fn.now() });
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
          clinical_context: "Alerta nivel 3: propagacao sintetica projeta risco de falencia em 72h."
        });
      }
    }
  }
}
