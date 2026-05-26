export async function up(knex) {
  await knex.schema.createTable("exam_types", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.string("code").notNullable().unique();
    table.string("name").notNullable();
    table.decimal("trust_weight", 5, 4).notNullable();
    table.timestamps(true, true);
  });

  await knex.schema.createTable("exams", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("exam_type_id").notNullable().references("id").inTable("exam_types");
    table.timestamp("collected_at").notNullable().defaultTo(knex.fn.now());
    table.jsonb("values").notNullable();
    table.boolean("is_processed").notNullable().defaultTo(false);
    table.text("processing_error");
    table.timestamps(true, true);
    table.index(["patient_id", "collected_at"]);
  });

  await knex.schema.createTable("biomarker_snapshots", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("exam_id").references("id").inTable("exams").onDelete("SET NULL");
    table.timestamp("calculated_at").notNullable().defaultTo(knex.fn.now());
    table.decimal("nlr", 12, 6);
    table.decimal("delta_nlr", 12, 6);
    table.integer("nlr_alert_level").notNullable().defaultTo(0);
    table.decimal("ldh_rate", 12, 6);
    table.decimal("iamt", 12, 6);
    table.decimal("siri", 12, 6);
    table.jsonb("siri_weights").notNullable().defaultTo("{}");
    table.jsonb("ekf_state").notNullable().defaultTo("{}");
    table.jsonb("z_scores").notNullable().defaultTo("{}");
    table.decimal("confluence_score", 12, 6).notNullable().defaultTo(0);
    table.decimal("p_failure_72h", 12, 6).notNullable().defaultTo(0);
    table.integer("overall_alert_level").notNullable().defaultTo(0);
    table.timestamps(true, true);
    table.index(["patient_id", "calculated_at"]);
  });

  await knex.schema.createTable("alerts", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("biomarker_snapshot_id").references("id").inTable("biomarker_snapshots").onDelete("SET NULL");
    table.integer("level").notNullable();
    table.string("trigger_type").notNullable();
    table.jsonb("trigger_data").notNullable().defaultTo("{}");
    table.text("clinical_context").notNullable();
    table.boolean("is_read").notNullable().defaultTo(false);
    table.boolean("is_resolved").notNullable().defaultTo(false);
    table.timestamp("read_at");
    table.timestamp("resolved_at");
    table.text("resolution_notes");
    table.timestamps(true, true);
    table.index(["doctor_id", "is_resolved", "level"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("alerts");
  await knex.schema.dropTableIfExists("biomarker_snapshots");
  await knex.schema.dropTableIfExists("exams");
  await knex.schema.dropTableIfExists("exam_types");
}
