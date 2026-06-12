export async function up(knex) {
  await knex.schema.createTable("patient_appointments", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("owner_doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.string("professional").notNullable();
    table.string("specialty").notNullable();
    table.timestamp("scheduled_at").notNullable();
    table.string("status").notNullable().defaultTo("agendada");
    table.text("notes");
    table.timestamps(true, true);
    table.index(["owner_doctor_id", "scheduled_at"]);
    table.index(["patient_id", "scheduled_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_appointments");
}
