-- ============================================================================
-- Migration 013: Add Password Change Requirement to Users
-- Module A: User and Role Management (Authentication)
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Adds must_change_password flag to enforce first-login password
--              changes for newly provisioned accounts.
-- ============================================================================

ALTER TABLE users
    ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE AFTER is_verified;

