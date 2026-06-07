export async function up(knex) {
  await knex.schema.alterTable("users", (table) => {
    table.string("institution", 160);
  });
}

export async function down(knex) {
  await knex.schema.alterTable("users", (table) => {
    table.dropColumn("institution");
  });
}
