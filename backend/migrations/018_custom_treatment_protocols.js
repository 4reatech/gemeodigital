export async function up(knex) {
  await knex.schema.createTable("custom_treatment_protocols", (table) => {
    table.uuid("id").primary();
    table.string("code", 96).notNullable().unique();
    table.uuid("doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("patient_id").references("id").inTable("patients").onDelete("CASCADE");
    table.string("scope", 24).notNullable().defaultTo("patient");
    table.string("name", 180).notNullable();
    table.string("cancer_group", 48).notNullable();
    table.string("category", 32).notNullable();
    table.text("indication").notNullable();
    table.text("mechanism").notNullable();
    table.string("line_of_therapy", 80);
    table.string("treatment_intent", 80);
    table.jsonb("agent_names").notNullable().defaultTo("[]");
    table.jsonb("dose_schedule").notNullable().defaultTo("{}");
    table.jsonb("biomarker_labels").notNullable().defaultTo("[]");
    table.jsonb("monitoring").notNullable().defaultTo("[]");
    table.jsonb("organs_risk").notNullable().defaultTo("[]");
    table.string("base_treatment_code", 120);
    table.string("evidence_title", 240);
    table.text("evidence_url");
    table.string("evidence_level", 32).notNullable().defaultTo("LEVEL_D");
    table.string("regulatory_status", 80).notNullable().defaultTo("not_verified");
    table.boolean("off_label").notNullable().defaultTo(false);
    table.boolean("experimental").notNullable().defaultTo(false);
    table.boolean("is_simulatable").notNullable().defaultTo(false);
    table.text("simulation_block_reason");
    table.text("notes");
    table.string("status", 24).notNullable().defaultTo("active");
    table.integer("version").notNullable().defaultTo(1);
    table.timestamp("acknowledged_unvalidated_at").notNullable();
    table.timestamps(true, true);
    table.index(["doctor_id", "cancer_group", "status"], "custom_treatment_doctor_cancer_idx");
    table.index(["patient_id", "status"], "custom_treatment_patient_idx");
  });

  await knex.schema.createTable("custom_treatment_audit_events", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("protocol_id").notNullable().references("id").inTable("custom_treatment_protocols").onDelete("CASCADE");
    table.uuid("actor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.string("action", 32).notNullable();
    table.jsonb("snapshot").notNullable().defaultTo("{}");
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.index(["protocol_id", "created_at"], "custom_treatment_audit_protocol_idx");
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("custom_treatment_audit_events");
  await knex.schema.dropTableIfExists("custom_treatment_protocols");
}
