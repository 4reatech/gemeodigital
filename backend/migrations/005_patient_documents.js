export async function up(knex) {
  await knex.schema.createTable("patient_documents", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("patient_id").notNullable().references("id").inTable("patients").onDelete("CASCADE");
    table.uuid("doctor_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    table.string("file_name").notNullable();
    table.string("document_type").notNullable().defaultTo("outro");
    table.string("mime_type").notNullable();
    table.integer("size_bytes").notNullable().defaultTo(0);
    table.text("content_base64").notNullable();
    table.text("notes");
    table.timestamp("uploaded_at").notNullable().defaultTo(knex.fn.now());
    table.timestamps(true, true);
    table.index(["patient_id", "uploaded_at"]);
    table.index(["doctor_id", "uploaded_at"]);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists("patient_documents");
}
