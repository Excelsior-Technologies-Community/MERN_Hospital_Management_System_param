# Database Management – Hospital Management System

This directory houses the versioned schema migrations and seed scripts for the multi-tenant MySQL 8.0 database `hospital_management_system`.

---

## 1. Directory Structure

```
database/
│
├── migrations/                                     # 12 Sequential Migration Files
│   ├── 001_create_global_masters.sql               # Countries, States, Cities, Global Masters
│   ├── 002_create_user_and_role_tables.sql         # Roles, Users, Password Resets
│   ├── 003_create_hospital_tables.sql              # Hospitals, Hospital Admin Assignments
│   ├── 004_create_department_tables.sql            # Hospital Depts, Designations, Doctors, Staff
│   ├── 005_create_patient_tables.sql               # Patients, Allergies, Chronic, Vitals, History
│   ├── 006_create_appointment_tables.sql           # Appointments, Slots, Tokens, Reschedules
│   ├── 007_create_ward_bed_tables.sql              # Wards, Beds, Bed Assignments
│   ├── 008_create_medicine_pharmacy_tables.sql     # Medicines, Inventory Batches, Rx, Pharmacy Bills
│   ├── 009_create_admission_tables.sql             # IPD Admissions, Daily Rounds, Discharge
│   ├── 010_create_consultation_billing_tables.sql  # OPD Consultation Bills & Payment Lifecycle
│   ├── 011_create_laboratory_tables.sql            # Lab Tests, Orders, Reports & Verification
│   ├── 012_create_notification_audit_tables.sql    # User Notifications, Email Tracking, Audit Logs
│   └── 013_add_password_change_requirement.sql    # First-login password change requirement flag
│
├── seeders/
│   └── 001_seed_system_masters.sql                 # Baseline Roles, Global Depts, Designations, Tests
│
└── README.md
```

---

## 2. Key Database Architecture Rules

1. **Hospital-Scoped Data Isolation:**
   - Every operational entity (`patients`, `appointments`, `doctor_profiles`, `hospital_staff_profiles`, `hospital_departments`, `hospital_wards`, `medicines`, `prescriptions`, `patient_admissions`, `consultation_bills`, `pharmacy_bills`, `patient_lab_tests`) carries a mandatory `hospital_id` foreign key referencing `hospitals(id)` with `ON DELETE CASCADE`.
   - Multi-tenant queries filter by `hospital_id` via backend middleware context.

2. **Hospital-Wise UHID Uniqueness:**
   - Patient Unique Hospital Identification Number (UHID) is strictly unique **within** each hospital tenant, not globally:
     ```sql
     CONSTRAINT uq_hospital_uhid UNIQUE (hospital_id, uhid)
     ```

3. **Doctor License Uniqueness:**
   - Medical licenses are unique across the platform:
     ```sql
     CONSTRAINT uq_doc_medical_license UNIQUE (medical_license_number)
     ```

4. **Inventory & Negative Stock Protection:**
   - Stock quantities in `medicine_inventory` enforce a non-negative check constraint:
     ```sql
     CONSTRAINT chk_stock_non_negative CHECK (quantity_in_stock >= 0)
     ```

5. **Decoupled Workflows:**
   - Electronic prescription creation (`prescriptions`, `prescription_items`) is strictly decoupled from pharmacy dispensing and stock deduction (`pharmacy_bills`, `pharmacy_bill_items`).

---

## 3. Migration & Seeding Instructions

### 3.1 Prerequisites
Ensure MySQL 8.0 is running on `localhost:3306`. Configure credentials in `apps/backend-api/.env`:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_NAME=hospital_management_system
```

### 3.2 Execute Migrations
From the repository root:
```bash
npm run migrate
```
*This automatically creates the database `hospital_management_system` if not present, initializes the `_migrations` tracking table, and applies all 12 migration files in dependency order.*

### 3.3 Execute Master Data Seeders
```bash
npm run seed
```
*Seeds baseline system roles (`SUPER_ADMIN`, `HOSPITAL_ADMIN`, `DOCTOR`, `STAFF`, `PATIENT`), 11 global departments, 12 global designations, 9 medicine categories, 11 standard diagnostic laboratory tests, and reference countries.*

