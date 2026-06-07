export async function up(knex) {
  await knex.schema.createTable("patient_care_handoffs", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("created_by").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.text("note").notNullable();
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.index(["patient_id", "created_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_care_handoffs");
}
