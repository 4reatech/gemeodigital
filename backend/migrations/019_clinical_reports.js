export async function up(knex) {
  await knex.schema.createTable("clinical_reports", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("owner_doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("patient_id").references("id").inTable("patients").onDelete("SET NULL");
    table.uuid("simulation_id").references("id").inTable("simulation_trajectories").onDelete("SET NULL");
    table.string("title", 240).notNullable();
    table.string("period", 120).notNullable().defaultTo("Não informado");
    table.string("status", 24).notNullable().defaultTo("rascunho");
    table.string("origin", 24).notNullable().defaultTo("manual");
    table.string("model_version", 120);
    table.string("result_checksum", 128);
    table.string("document_checksum", 128);
    table.jsonb("audit_snapshot").notNullable().defaultTo("{}");
    table.string("medical_review_status", 24).notNullable().defaultTo("pendente");
    table.jsonb("medical_review").notNullable().defaultTo("{}");
    table.timestamp("generated_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("finalized_at");
    table.timestamp("reviewed_at");
    table.uuid("reviewed_by").references("id").inTable("users").onDelete("SET NULL");
    table.timestamps(true, true);
    table.index(["owner_doctor_id", "updated_at"]);
    table.index(["patient_id", "updated_at"]);
  });

  await knex.raw("CREATE UNIQUE INDEX clinical_reports_simulation_owner_idx ON clinical_reports (owner_doctor_id, simulation_id)");
  await knex.raw("ALTER TABLE clinical_reports ADD CONSTRAINT clinical_reports_status_check CHECK (status IN ('rascunho', 'finalizado'))");
  await knex.raw("ALTER TABLE clinical_reports ADD CONSTRAINT clinical_reports_origin_check CHECK (origin IN ('manual', 'simulacao'))");
  await knex.raw("ALTER TABLE clinical_reports ADD CONSTRAINT clinical_reports_review_check CHECK (medical_review_status IN ('pendente', 'revisado', 'rejeitado'))");
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("clinical_reports");
}
