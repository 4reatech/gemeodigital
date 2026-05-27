import bcrypt from "bcrypt";

export async function seed(knex) {
  if (await knex.schema.hasTable("patient_documents")) await knex("patient_documents").del();
  await knex("therapy_weights").del();
  await knex("therapy_cycles").del();
  await knex("patient_therapies").del();
  await knex("simulation_trajectories").del();
  await knex("alerts").del();
  await knex("biomarker_snapshots").del();
  await knex("exams").del();
  await knex("patient_state").del();
  await knex("patients").del();
  await knex("users").del();
  await knex("roles").del();
  await knex("exam_types").del();
  await knex("therapy_types").del();

  await knex("roles").insert([{ name: "doctor" }, { name: "admin" }, { name: "nurse" }]);

  await knex("exam_types").insert([
    { code: "hemograma", name: "Hemograma", trust_weight: 0.9 },
    { code: "tomografia", name: "Tomografia institucional", trust_weight: 0.95 },
    { code: "ctdna", name: "ctDNA", trust_weight: 0.75 },
    { code: "ldh", name: "LDH", trust_weight: 0.9 },
    { code: "pd_l1", name: "PD-L1", trust_weight: 0.8 },
    { code: "enzimas_hepaticas", name: "Enzimas hepaticas", trust_weight: 0.9 },
    { code: "laboratorio_externo", name: "Exame laboratorio externo", trust_weight: 0.65 }
  ]);

  await knex("therapy_types").insert([
    { code: "pembrolizumab", name: "Pembrolizumab", v: 6.0, cl: 0.22, emax: 0.78, ec50: 2.5, hill_n: 1.1, toxicity_profile: json({ hepatic: 0.24, endocrine: 0.2, pulmonary: 0.12 }) },
    { code: "nivolumabe", name: "Nivolumabe", v: 8.0, cl: 0.21, emax: 0.74, ec50: 2.2, hill_n: 1.05, toxicity_profile: json({ hepatic: 0.22, endocrine: 0.18, pulmonary: 0.14 }) },
    { code: "carboplatina", name: "Carboplatina", v: 16.0, cl: 4.4, emax: 0.82, ec50: 3.4, hill_n: 1.3, toxicity_profile: json({ hematologic: 0.45, renal: 0.22, neurologic: 0.12 }) },
    { code: "paclitaxel", name: "Paclitaxel", v: 67.0, cl: 15.0, emax: 0.8, ec50: 4.1, hill_n: 1.4, toxicity_profile: json({ neurologic: 0.38, hematologic: 0.28, hepatic: 0.14 }) },
    { code: "sbrt", name: "Radioterapia SBRT", v: 1.0, cl: 0.05, emax: 0.86, ec50: 1.8, hill_n: 1.0, toxicity_profile: json({ pulmonary: 0.34, local: 0.42, fatigue: 0.2 }) }
  ]);

  const [doctor] = await knex("users")
    .insert({
      name: "Medico Teste",
      email: "medico@gemeodigital.local",
      password_hash: await bcrypt.hash("Senha123!", 10),
      role: "doctor",
      crm: "12345-PE",
      specialty: "Oncologia Clinica"
    })
    .returning("*");

  const [patient] = await knex("patients")
    .insert({
      doctor_id: doctor.id,
      name: "Paciente Teste",
      birth_date: "1978-02-15",
      sex: "F",
      tumor_type: "pulmao",
      treatment_line: "1L",
      ecog: 1,
      demographics: json({ weight_kg: 68, height_cm: 164 })
    })
    .returning("*");

  await knex("patient_state").insert({
    patient_id: patient.id,
    state_vector: json([120, 80]),
    r: 0.025,
    k: 1000,
    delta: 0.0009,
    sigma: 1.2,
    rho: 0.08,
    eta: 75,
    mu: 0.015,
    alpha: 0.0005,
    p_matrix: json([[4, 0], [0, 4]]),
    q_matrix: json([[0.05, 0], [0, 0.05]]),
    r_matrix: json([[0.1, 0], [0, 0.1]]),
    mode: "single"
  });

  const hemograma = await knex("exam_types").where({ code: "hemograma" }).first();
  const ldh = await knex("exam_types").where({ code: "ldh" }).first();

  const [exam1] = await knex("exams")
    .insert({
      patient_id: patient.id,
      exam_type_id: hemograma.id,
      collected_at: knex.raw("now() - interval '14 days'"),
      values: json({ neutrophils: 4100, lymphocytes: 1600, platelets: 230000 }),
      is_processed: true
    })
    .returning("*");

  await knex("exams").insert({
    patient_id: patient.id,
    exam_type_id: ldh.id,
    collected_at: knex.raw("now() - interval '7 days'"),
    values: json({ ldh: 245, ldh_ref: 250 }),
    is_processed: true
  });

  await knex("biomarker_snapshots").insert([
    {
      patient_id: patient.id,
      exam_id: exam1.id,
      nlr: 2.56,
      delta_nlr: 0,
      ldh_rate: 0,
      iamt: 0.98,
      siri: 0.52,
      siri_weights: json({ w1: 0.3, w2: 0.25, w3: 0.25, w4: 0.2 }),
      ekf_state: json({ stateVector: [120, 80] }),
      z_scores: json({ nlr: 0, iamt: 0, siri: 0 }),
      confluence_score: 0,
      p_failure_72h: 0,
      overall_alert_level: 0
    }
  ]);
}

function json(value) {
  return JSON.stringify(value);
}
