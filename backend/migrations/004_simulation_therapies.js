export async function up(knex) {
  await knex.schema.createTable("simulation_trajectories", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.jsonb("trajectory_data").notNullable();
    table.integer("n").notNullable();
    table.integer("horizon_days").notNullable();
    table.integer("step_hours").notNullable();
    table.jsonb("parameters_used").notNullable();
    table.boolean("is_latest").notNullable().defaultTo(true);
    table.timestamps(true, true);
    table.index(["patient_id", "is_latest"]);
  });

  await knex.schema.createTable("therapy_types", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.string("code").notNullable().unique();
    table.string("name").notNullable();
    table.decimal("v", 12, 6).notNullable();
    table.decimal("cl", 12, 6).notNullable();
    table.decimal("emax", 12, 6).notNullable();
    table.decimal("ec50", 12, 6).notNullable();
    table.decimal("hill_n", 12, 6).notNullable();
    table.jsonb("toxicity_profile").notNullable().defaultTo("{}");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("patient_therapies", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("therapy_type_id").notNullable().references("id").inTable("therapy_types");
    table.timestamp("started_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("ended_at");
    table.boolean("is_active").notNullable().defaultTo(true);
    table.jsonb("individual_pkpd").notNullable().defaultTo("{}");
    table.decimal("resistance_rho", 12, 8).notNullable().defaultTo(0);
    table.timestamps(true, true);
    table.index(["patient_id", "is_active"]);
  });

  await knex.schema.createTable("therapy_cycles", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_therapy_id").notNullable().references("id").inTable("patient_therapies").onDelete("CASCADE");
    table.integer("cycle_number").notNullable();
    table.timestamp("administered_at").notNullable().defaultTo(knex.fn.now());
    table.decimal("planned_dose", 12, 6).notNullable();
    table.decimal("administered_dose", 12, 6).notNullable();
    table.specificType("dose_fraction", "numeric generated always as (administered_dose / nullif(planned_dose, 0)) stored");
    table.jsonb("metadata").notNullable().defaultTo("{}");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("therapy_weights", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("biomarker_snapshot_id").references("id").inTable("biomarker_snapshots").onDelete("SET NULL");
    table.uuid("therapy_cycle_id").references("id").inTable("therapy_cycles").onDelete("SET NULL");
    table.jsonb("lambda_weights").notNullable();
    table.jsonb("dirichlet_alphas").notNullable();
    table.decimal("bliss_index", 12, 6);
    table.decimal("stc", 12, 6);
    table.timestamps(true, true);
    table.index(["patient_id", "created_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("therapy_weights");
  await knex.schema.dropTableIfExists("therapy_cycles");
  await knex.schema.dropTableIfExists("patient_therapies");
  await knex.schema.dropTableIfExists("therapy_types");
  await knex.schema.dropTableIfExists("simulation_trajectories");
}
