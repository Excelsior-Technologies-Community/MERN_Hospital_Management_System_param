/**
 * Core Configuration Constants for Hospital Management System
 */

export const DATABASE_CONFIG = {
  DEFAULT_DATABASE_NAME: 'hospital_management_system',
  DEFAULT_PORT: 3306,
  DEFAULT_HOST: 'localhost',
  DEFAULT_USER: 'root',
  DEFAULT_CONNECTION_LIMIT: 10,
};

export const UHID_CONFIG = {
  SCOPE: 'HOSPITAL_WISE', // Unique per hospital as approved
  FORMAT_PREFIX: 'UHID',
};

export const SYSTEM_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  HOSPITAL_ADMIN: 'HOSPITAL_ADMIN',
  DOCTOR: 'DOCTOR',
  STAFF: 'STAFF',
  PATIENT: 'PATIENT',
};

export const STAFF_TYPES = {
  RECEPTIONIST: 'RECEPTIONIST',
  PHARMACIST: 'PHARMACIST',
  LAB_TECHNICIAN: 'LAB_TECHNICIAN',
  NURSE: 'NURSE',
  ACCOUNTANT: 'ACCOUNTANT',
};

export const ENVIRONMENT_MODES = {
  DEVELOPMENT: 'development',
  PRODUCTION: 'production',
  TEST: 'test',
};

