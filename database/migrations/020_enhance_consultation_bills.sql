-- ============================================================================
-- Migration 020: Enhance Consultation Bills & Email Tracking
-- Module: Task 18 — Consultation Billing & Payment Management
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Extends consultation_bills with received_by user tracking
--              and links consultation_bill_id in email_notification_tracking.
-- ============================================================================

-- 1. Enhance consultation_bills with receiver user tracking
ALTER TABLE consultation_bills
    ADD COLUMN received_by INT NULL AFTER billed_by,
    ADD CONSTRAINT fk_bill_receiver FOREIGN KEY (received_by) REFERENCES users(id) ON DELETE SET NULL;

-- 2. Enhance email_notification_tracking with consultation bill linkage
ALTER TABLE email_notification_tracking
    ADD COLUMN consultation_bill_id INT NULL AFTER pharmacy_bill_id,
    ADD CONSTRAINT fk_email_cb FOREIGN KEY (consultation_bill_id) REFERENCES consultation_bills(id) ON DELETE SET NULL,
    ADD INDEX idx_email_event_cb (event_type, consultation_bill_id);
