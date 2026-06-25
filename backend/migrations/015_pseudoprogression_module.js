export async function up(knex) {
  await knex.schema.alterTable("patient_state", (table) => {
    table.decimal("beta_inflammation", 12, 8).notNullable().defaultTo(0.015);
    table.decimal("gamma_inflammation", 12, 8).notNullable().defaultTo(0.08);
    table.decimal("inflammation_eta", 18, 6).notNullable().defaultTo(75);
    table.decimal("inflammation_immune_feedback", 12, 8).notNullable().defaultTo(0.012);
    table.string("model_version").notNullable().defaultTo("tumor_immune_pseudo_progression_v1");
    table.jsonb("state_components").notNullable().defaultTo("{}");
  });

  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.decimal("pseudoprogression_index", 6, 2);
    table.string("pseudoprogression_classification");
    table.string("pseudoprogression_confidence");
    table.decimal("viable_tumor_volume", 18, 6);
    table.decimal("inflammatory_volume", 18, 6);
    table.decimal("observed_volume", 18, 6);
  });
}

export async function down(knex) {
  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.dropColumn("observed_volume");
    table.dropColumn("inflammatory_volume");
    table.dropColumn("viable_tumor_volume");
    table.dropColumn("pseudoprogression_confidence");
    table.dropColumn("pseudoprogression_classification");
    table.dropColumn("pseudoprogression_index");
  });

  await knex.schema.alterTable("patient_state", (table) => {
    table.dropColumn("state_components");
    table.dropColumn("model_version");
    table.dropColumn("inflammation_immune_feedback");
    table.dropColumn("inflammation_eta");
    table.dropColumn("gamma_inflammation");
    table.dropColumn("beta_inflammation");
  });
}
