export async function up(knex) {
  await knex.schema.createTable("patient_symptom_records", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.string("symptom_name").notNullable();
    table.integer("intensity").notNullable();
    table.text("observation");
    table.timestamp("recorded_at").notNullable().defaultTo(knex.fn.now());
    table.string("source").notNullable().defaultTo("painel_paciente");
    table.timestamps(true, true);
    table.index(["patient_id", "recorded_at"]);
    table.index(["doctor_id", "recorded_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_symptom_records");
}
