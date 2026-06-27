export async function up(knex) {
  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.jsonb("scientific_evidence").notNullable().defaultTo("{}");
    table.jsonb("parameter_provenance").notNullable().defaultTo("{}");
    table.jsonb("confidence_breakdown").notNullable().defaultTo("{}");
    table.jsonb("sensitivity_analysis").notNullable().defaultTo("{}");
    table.jsonb("uncertainty_propagation").notNullable().defaultTo("{}");
    table.jsonb("regulatory_metadata").notNullable().defaultTo("{}");
  });
}

export async function down(knex) {
  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.dropColumn("regulatory_metadata");
    table.dropColumn("uncertainty_propagation");
    table.dropColumn("sensitivity_analysis");
    table.dropColumn("confidence_breakdown");
    table.dropColumn("parameter_provenance");
    table.dropColumn("scientific_evidence");
  });
}
