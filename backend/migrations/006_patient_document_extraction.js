export async function up(knex) {
  await knex.schema.alterTable("patient_documents", (table) => {
    table.string("processing_status").notNullable().defaultTo("pending");
    table.text("extracted_text");
    table.jsonb("structured_data");
    table.jsonb("extracted_biomarkers");
    table.jsonb("critical_findings");
    table.text("clinical_summary");
    table.string("ocr_version");
    table.timestamp("processed_at");
  });
}

export async function down(knex) {
  await knex.schema.alterTable("patient_documents", (table) => {
    table.dropColumn("processed_at");
    table.dropColumn("ocr_version");
    table.dropColumn("clinical_summary");
    table.dropColumn("critical_findings");
    table.dropColumn("extracted_biomarkers");
    table.dropColumn("structured_data");
    table.dropColumn("extracted_text");
    table.dropColumn("processing_status");
  });
}
