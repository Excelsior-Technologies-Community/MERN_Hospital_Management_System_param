-- ============================================================================
-- Migration 012: Notifications and Audit Logging
-- Module L: Notifications and Audit
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Establishes user notification inbox, outbound email delivery
--              tracking, and immutable security audit activity logs.
-- ============================================================================

-- 1. Notification Records (In-App User Notifications)
CREATE TABLE IF NOT EXISTS notification_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NULL,
    recipient_user_id INT NOT NULL,
    notification_type VARCHAR(50) NOT NULL, -- e.g. 'APPOINTMENT_CONFIRMED', 'LAB_RESULT_READY', 'PRESCRIPTION_ISSUED'
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_user FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notif_user_unread (recipient_user_id, is_read)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Email Notification Tracking
CREATE TABLE IF NOT EXISTS email_notification_tracking (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NULL,
    recipient_email VARCHAR(150) NOT NULL,
    template_code VARCHAR(50) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    status ENUM('QUEUED', 'SENT', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    error_message TEXT NULL,
    sent_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_email_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL,
    INDEX idx_email_status (status),
    INDEX idx_email_recipient (recipient_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Account Activity Audit Logs
CREATE TABLE IF NOT EXISTS account_activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NULL,
    user_id INT NULL,
    action VARCHAR(100) NOT NULL, -- e.g. 'LOGIN', 'LOGOUT', 'UPDATE_PASSWORD', 'RECORD_CREATED', 'STATUS_CHANGE'
    entity_type VARCHAR(50) NOT NULL, -- e.g. 'USER', 'APPOINTMENT', 'ADMISSION', 'BILL'
    entity_id INT NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    details_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_hosp FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE SET NULL,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_action (action),
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

