export async function up(knex) {
  await knex.schema.createTable("clinical_timeline_events", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("created_by_id").references("id").inTable("users").onDelete("SET NULL");
    table.string("event_type").notNullable();
    table.string("title").notNullable();
    table.text("description").notNullable();
    table.timestamp("event_date").notNullable();
    table.string("severity").notNullable().defaultTo("NONE");
    table.string("source").notNullable().defaultTo("PROFESSIONAL");
    table.string("related_entity_type");
    table.uuid("related_entity_id");
    table.jsonb("metadata_json").notNullable().defaultTo("{}");
    table.timestamps(true, true);
    table.index(["patient_id", "event_date"]);
    table.index(["created_by_id", "created_at"]);
    table.index(["event_type"]);
    table.index(["severity"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("clinical_timeline_events");
}
