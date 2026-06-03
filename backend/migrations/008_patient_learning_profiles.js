export async function up(knex) {
  await knex.schema.createTable("patient_learning_profiles", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().unique().references("id").inTable("patients").onDelete("CASCADE");
    table.string("model_version").notNullable().defaultTo("online-logistic-v1");
    table.jsonb("weights").notNullable().defaultTo("{}");
    table.decimal("bias", 14, 8).notNullable().defaultTo(0);
    table.jsonb("feature_stats").notNullable().defaultTo("{}");
    table.integer("training_count").notNullable().defaultTo(0);
    table.uuid("last_trained_snapshot_id").references("id").inTable("biomarker_snapshots").onDelete("SET NULL");
    table.jsonb("last_prediction").notNullable().defaultTo("{}");
    table.text("ai_summary");
    table.string("ai_model");
    table.string("calibration_stage").notNullable().defaultTo("insuficiente");
    table.timestamps(true, true);
    table.index(["patient_id", "calibration_stage"]);
  });

  await knex.schema.createTable("patient_learning_events", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("biomarker_snapshot_id").references("id").inTable("biomarker_snapshots").onDelete("SET NULL");
    table.uuid("previous_snapshot_id").references("id").inTable("biomarker_snapshots").onDelete("SET NULL");
    table.string("event_type").notNullable();
    table.jsonb("features").notNullable().defaultTo("{}");
    table.integer("label");
    table.decimal("prediction_probability", 14, 8);
    table.decimal("loss", 14, 8);
    table.jsonb("weight_delta").notNullable().defaultTo("{}");
    table.text("ai_summary");
    table.timestamps(true, true);
    table.index(["patient_id", "created_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_learning_events");
  await knex.schema.dropTableIfExists("patient_learning_profiles");
}
