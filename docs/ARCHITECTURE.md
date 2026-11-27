# Hospital Management System – Architecture Specification

## Approved Multi-Tenant Architecture
- Monorepo using npm workspaces
- JavaScript ES modules across all apps and packages
- MySQL 8.0 relational database
- Port allocation:
  - Patient Website / Portal: 3000
  - Super Admin Panel: 3001
  - Hospital Admin Panel: 3002
  - Doctor Panel: 3003
  - Hospital Staff Panel: 3004
  - Backend API: 5000
- Multi-tenancy: Logical isolation via indexed `hospital_id` with role-based access control.
- UHID Foundation: Hospital-wise unique patient identification number foundation prepared in configuration.

