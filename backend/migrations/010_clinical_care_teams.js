export async function up(knex) {
  await knex.schema.createTable("clinical_professionals", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("owner_doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("user_id").references("id").inTable("users").onDelete("SET NULL");
    table.string("name").notNullable();
    table.string("email").notNullable();
    table.string("crm");
    table.string("specialty").notNullable();
    table.string("institution");
    table.string("professional_type").notNullable().defaultTo("medico");
    table.string("phone");
    table.string("availability");
    table.string("status").notNullable().defaultTo("convidado");
    table.timestamps(true, true);
    table.unique(["owner_doctor_id", "email"]);
    table.index(["owner_doctor_id", "status"]);
  });

  await knex.schema.createTable("patient_team_members", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("professional_id").notNullable().references("id").inTable("clinical_professionals").onDelete("CASCADE");
    table.string("care_role").notNullable().defaultTo("apoio_clinico");
    table.boolean("is_primary").notNullable().defaultTo(false);
    table.boolean("receives_alerts").notNullable().defaultTo(true);
    table.string("access_level").notNullable().defaultTo("clinico");
    table.text("notes");
    table.timestamp("started_at").notNullable().defaultTo(knex.fn.now());
    table.timestamp("ended_at");
    table.text("end_reason");
    table.uuid("created_by").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.timestamps(true, true);
    table.index(["patient_id", "ended_at"]);
    table.index(["professional_id", "ended_at"]);
  });

  await knex.schema.createTable("patient_care_coordination", (table) => {
    table.uuid("patient_id").primary().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("coordinator_member_id").references("id").inTable("patient_team_members").onDelete("SET NULL");
    table.string("priority").notNullable().defaultTo("rotina");
    table.timestamp("next_case_review_at");
    table.text("handoff_notes");
    table.uuid("updated_by").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.timestamps(true, true);
  });

  await knex.schema.createTable("care_team_tasks", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("assigned_member_id").references("id").inTable("patient_team_members").onDelete("SET NULL");
    table.string("title").notNullable();
    table.text("description");
    table.timestamp("due_at");
    table.string("priority").notNullable().defaultTo("rotina");
    table.string("status").notNullable().defaultTo("aberta");
    table.uuid("created_by").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.uuid("completed_by").references("id").inTable("users").onDelete("SET NULL");
    table.timestamp("completed_at");
    table.timestamps(true, true);
    table.index(["patient_id", "status", "due_at"]);
    table.index(["assigned_member_id", "status"]);
  });

  await knex.schema.createTable("care_team_audit_events", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("actor_user_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.string("event_type").notNullable();
    table.jsonb("details").notNullable().defaultTo("{}");
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now());
    table.index(["patient_id", "created_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("care_team_audit_events");
  await knex.schema.dropTableIfExists("care_team_tasks");
  await knex.schema.dropTableIfExists("patient_care_coordination");
  await knex.schema.dropTableIfExists("patient_team_members");
  await knex.schema.dropTableIfExists("clinical_professionals");
}
