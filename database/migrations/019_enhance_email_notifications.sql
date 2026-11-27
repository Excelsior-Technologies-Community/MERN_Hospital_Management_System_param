-- ============================================================================
-- Migration 019: Enhance Email Notification Tracking
-- Module: Task 17 — Automated Email Notification System
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Extends email_notification_tracking with patient reference,
--              entity linkages (appointment, follow-up, pharmacy bill),
--              event types, unique deduplication key, retry tracking,
--              and JSON payload storage.
-- ============================================================================

-- 1. Enhance email_notification_tracking Table
ALTER TABLE email_notification_tracking
    ADD COLUMN patient_id INT NULL AFTER hospital_id,
    ADD COLUMN appointment_id INT NULL AFTER patient_id,
    ADD COLUMN follow_up_id INT NULL AFTER appointment_id,
    ADD COLUMN pharmacy_bill_id INT NULL AFTER follow_up_id,
    ADD COLUMN event_type VARCHAR(50) NOT NULL DEFAULT 'GENERAL' AFTER template_code,
    ADD COLUMN dedup_key VARCHAR(191) NULL AFTER subject,
    ADD COLUMN attempt_count INT NOT NULL DEFAULT 1 AFTER status,
    ADD COLUMN retry_count INT NOT NULL DEFAULT 0 AFTER attempt_count,
    ADD COLUMN last_attempt_at DATETIME NULL AFTER retry_count,
    ADD COLUMN payload_json JSON NULL AFTER error_message,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

-- 2. Add Foreign Keys and Deduplication Index
ALTER TABLE email_notification_tracking
    ADD CONSTRAINT fk_email_pat FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_email_app FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_email_fu FOREIGN KEY (follow_up_id) REFERENCES follow_ups(id) ON DELETE SET NULL,
    ADD CONSTRAINT fk_email_pb FOREIGN KEY (pharmacy_bill_id) REFERENCES pharmacy_bills(id) ON DELETE SET NULL,
    ADD UNIQUE INDEX uq_email_dedup (dedup_key),
    ADD INDEX idx_email_event_app (event_type, appointment_id),
    ADD INDEX idx_email_event_pb (event_type, pharmacy_bill_id),
    ADD INDEX idx_email_patient (patient_id);
