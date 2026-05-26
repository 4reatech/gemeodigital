export async function up(knex) {
  await knex.schema.createTable("patients", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.string("name").notNullable();
    table.date("birth_date");
    table.string("sex");
    table.string("tumor_type").notNullable();
    table.string("treatment_line");
    table.integer("ecog").notNullable().defaultTo(0);
    table.boolean("is_active").notNullable().defaultTo(true);
    table.jsonb("demographics").notNullable().defaultTo("{}");
    table.timestamps(true, true);
    table.index(["doctor_id", "is_active"]);
  });

  await knex.schema.createTable("patient_state", (table) => {
    table.uuid("patient_id").primary().references("id").inTable("patients").onDelete("CASCADE");
    table.jsonb("state_vector").notNullable();
    table.decimal("r", 12, 8).notNullable();
    table.decimal("k", 18, 6).notNullable();
    table.decimal("delta", 12, 8).notNullable();
    table.decimal("sigma", 12, 8).notNullable();
    table.decimal("rho", 12, 8).notNullable();
    table.decimal("eta", 18, 6).notNullable();
    table.decimal("mu", 12, 8).notNullable();
    table.decimal("alpha", 12, 8).notNullable();
    table.jsonb("p_matrix").notNullable();
    table.jsonb("q_matrix").notNullable();
    table.jsonb("r_matrix").notNullable();
    table.string("mode").notNullable().defaultTo("single");
    table.timestamp("last_propagated_at").defaultTo(knex.fn.now());
    table.timestamps(true, true);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_state");
  await knex.schema.dropTableIfExists("patients");
}
