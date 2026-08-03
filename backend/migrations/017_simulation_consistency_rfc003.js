export async function up(knex) {
  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.bigInteger("simulation_seed");
    table.bigInteger("baseline_seed");
    table.string("input_fingerprint", 64);
    table.string("engine_version").notNullable().defaultTo("legacy");
    table.jsonb("sampled_parameters").notNullable().defaultTo("{}");
    table.jsonb("result_summary").notNullable().defaultTo("{}");
    table.jsonb("audit_result").notNullable().defaultTo("{}");
    table.string("audit_status").notNullable().defaultTo("legacy");
    table.boolean("report_allowed").notNullable().defaultTo(false);
    table.string("result_checksum", 64);
  });
  await knex.raw("CREATE UNIQUE INDEX simulation_patient_fingerprint_idx ON simulation_trajectories (patient_id, input_fingerprint, engine_version) WHERE input_fingerprint IS NOT NULL AND audit_status = 'passed'");
}

export async function down(knex) {
  await knex.raw("DROP INDEX IF EXISTS simulation_patient_fingerprint_idx");
  await knex.schema.alterTable("simulation_trajectories", (table) => {
    table.dropColumn("result_checksum");
    table.dropColumn("report_allowed");
    table.dropColumn("audit_status");
    table.dropColumn("audit_result");
    table.dropColumn("result_summary");
    table.dropColumn("sampled_parameters");
    table.dropColumn("engine_version");
    table.dropColumn("input_fingerprint");
    table.dropColumn("baseline_seed");
    table.dropColumn("simulation_seed");
  });
}
