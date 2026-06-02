export async function up(knex) {
  await knex.schema.alterTable("patient_documents", (table) => {
    table.string("review_status").notNullable().defaultTo("pending");
    table.timestamp("reviewed_at");
    table.jsonb("value_traceability");
  });
}

export async function down(knex) {
  await knex.schema.alterTable("patient_documents", (table) => {
    table.dropColumn("value_traceability");
    table.dropColumn("reviewed_at");
    table.dropColumn("review_status");
  });
}
