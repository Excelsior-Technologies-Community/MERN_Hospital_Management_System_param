-- ============================================================================
-- Migration 015: Laboratory Enhancements (Task 12)
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds consultation linkage to patient_lab_tests, unique constraints
--              to prevent duplicate test requests and duplicate reports, and
--              metadata fields for report file storage and payment tracking.
-- ============================================================================

-- 1. Enhance patient_lab_tests with consultation_id and payment tracking fields
ALTER TABLE patient_lab_tests
  ADD COLUMN consultation_id INT NULL AFTER appointment_id,
  ADD COLUMN paid_at DATETIME NULL AFTER amount_charged,
  ADD COLUMN paid_by INT NULL AFTER paid_at;

ALTER TABLE patient_lab_tests
  ADD CONSTRAINT fk_ptest_consultation FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_ptest_paid_by FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT uq_app_lab_test UNIQUE (appointment_id, hospital_lab_test_id);

-- 2. Enhance lab_reports with file metadata and unique constraint on patient_lab_test_id
ALTER TABLE lab_reports
  ADD COLUMN file_name VARCHAR(255) NULL AFTER report_file_url,
  ADD COLUMN file_size INT NULL AFTER file_name,
  ADD COLUMN mime_type VARCHAR(100) NULL AFTER file_size;

ALTER TABLE lab_reports
  ADD CONSTRAINT uq_report_patient_lab_test UNIQUE (patient_lab_test_id);

