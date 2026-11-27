/**
 * Approved Application Ports for Hospital Management System
 * Strict compliance with Task 01 audit approval.
 */
export const APP_PORTS = {
  PATIENT_PORTAL: 3000,
  SUPER_ADMIN: 3001,
  HOSPITAL_ADMIN: 3002,
  DOCTOR_PANEL: 3003,
  STAFF_PANEL: 3004,
  BACKEND_API: 5000,
};

/**
 * Approved CORS Frontend Origins for Backend API
 */
export const FRONTEND_ORIGINS = [
  `http://localhost:${APP_PORTS.PATIENT_PORTAL}`,
  `http://localhost:${APP_PORTS.SUPER_ADMIN}`,
  `http://localhost:${APP_PORTS.HOSPITAL_ADMIN}`,
  `http://localhost:${APP_PORTS.DOCTOR_PANEL}`,
  `http://localhost:${APP_PORTS.STAFF_PANEL}`,
  `http://127.0.0.1:${APP_PORTS.PATIENT_PORTAL}`,
  `http://127.0.0.1:${APP_PORTS.SUPER_ADMIN}`,
  `http://127.0.0.1:${APP_PORTS.HOSPITAL_ADMIN}`,
  `http://127.0.0.1:${APP_PORTS.DOCTOR_PANEL}`,
  `http://127.0.0.1:${APP_PORTS.STAFF_PANEL}`,
];

