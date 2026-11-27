# Hospital Management System – Database Schema Documentation

**Database Engine:** MySQL 8.0 (InnoDB, `utf8mb4_unicode_ci`)
**Database Name:** `hospital_management_system`
**Architecture:** Multi-Tenant Relational Schema with Hospital-Scoped Isolation
**Task Deliverable:** Task 03

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    HOSPITALS ||--o{ USERS : "employs / registers"
    HOSPITALS ||--o{ HOSPITAL_ADMIN_ASSIGNMENTS : "managed_by"
    HOSPITALS ||--o{ HOSPITAL_DEPARTMENTS : "configures"
    HOSPITALS ||--o{ DOCTOR_PROFILES : "employs"
    HOSPITALS ||--o{ HOSPITAL_STAFF_PROFILES : "employs"
    HOSPITALS ||--o{ PATIENTS : "registers"
    HOSPITALS ||--o{ HOSPITAL_WARDS : "operates"
    HOSPITALS ||--o{ MEDICINES : "stocks"
    HOSPITALS ||--o{ HOSPITAL_LAB_TESTS : "catalogs"

    GLOBAL_DEPARTMENTS ||--o{ HOSPITAL_DEPARTMENTS : "instantiates"
    GLOBAL_DESIGNATIONS ||--o{ HOSPITAL_DESIGNATIONS : "instantiates"
    GLOBAL_MEDICINE_CATEGORIES ||--o{ HOSPITAL_MEDICINE_CATEGORIES : "instantiates"
    GLOBAL_LAB_TESTS ||--o{ HOSPITAL_LAB_TESTS : "instantiates"

    USERS ||--o| DOCTOR_PROFILES : "doctor_identity"
    USERS ||--o| HOSPITAL_STAFF_PROFILES : "staff_identity"
    USERS ||--o| PATIENTS : "portal_identity"

    HOSPITAL_DEPARTMENTS ||--o{ DOCTOR_PROFILES : "belongs_to"
    HOSPITAL_DEPARTMENTS ||--o{ HOSPITAL_STAFF_PROFILES : "belongs_to"
    HOSPITAL_DEPARTMENTS ||--o{ HOSPITAL_WARDS : "oversees"

    DOCTOR_PROFILES ||--o{ DOCTOR_SCHEDULES : "has"
    DOCTOR_PROFILES ||--o{ APPOINTMENTS : "attends"
    DOCTOR_PROFILES ||--o{ PRESCRIPTIONS : "issues"
    DOCTOR_PROFILES ||--o{ DOCTOR_DAILY_ROUNDS : "conducts"

    PATIENTS ||--o{ PATIENT_ALLERGIES : "records"
    PATIENTS ||--o{ PATIENT_CHRONIC_CONDITIONS : "records"
    PATIENTS ||--o{ PATIENT_CURRENT_MEDICINES : "records"
    PATIENTS ||--o{ PATIENT_VITALS : "records"
    PATIENTS ||--o{ PATIENT_MEDICAL_HISTORY : "records"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    PATIENTS ||--o{ PRESCRIPTIONS : "receives"
    PATIENTS ||--o{ PATIENT_ADMISSIONS : "admitted"
    PATIENTS ||--o{ CONSULTATION_BILLS : "billed"
    PATIENTS ||--o{ PHARMACY_BILLS : "billed"
    PATIENTS ||--o{ PATIENT_LAB_TESTS : "ordered"

    APPOINTMENTS ||--o| CONSULTATION_BILLS : "settled_via"
    APPOINTMENTS ||--o{ APPOINTMENT_RESCHEDULE_HISTORY : "tracks"

    HOSPITAL_WARDS ||--o{ BEDS : "contains"
    BEDS ||--o{ BED_ASSIGNMENTS : "assigned"
    PATIENT_ADMISSIONS ||--o{ BED_ASSIGNMENTS : "occupies"
    PATIENT_ADMISSIONS ||--o{ DOCTOR_DAILY_ROUNDS : "examined_in"

    MEDICINES ||--o{ MEDICINE_INVENTORY : "batches"
    PRESCRIPTIONS ||--o{ PRESCRIPTION_ITEMS : "details"
    MEDICINES ||--o{ PRESCRIPTION_ITEMS : "prescribed"
    PHARMACY_BILLS ||--o{ PHARMACY_BILL_ITEMS : "contains"
    MEDICINE_INVENTORY ||--o{ PHARMACY_BILL_ITEMS : "deducted_from"
    PHARMACY_BILLS ||--o{ PHARMACY_PAYMENTS : "paid_by"

    PATIENT_LAB_TESTS ||--o{ LAB_REPORTS : "results_in"
    HOSPITAL_LAB_TESTS ||--o{ PATIENT_LAB_TESTS : "ordered_as"
```

---

## 2. Complete Module and Table Catalog

The schema encompasses **32 relational tables** organized across 12 sequential migrations:

| Migration | Table Name | Purpose / Domain |
|:---|:---|:---|
| **001** | `countries` | Global reference master for countries & phone codes |
| **001** | `states` | Regional state subdivisions linked to countries |
| **001** | `cities` | Urban municipality master linked to states |
| **001** | `global_departments` | Standardized department catalog (OPD, IPD, Cardiology, etc.) |
| **001** | `global_designations` | Standardized clinical & administrative titles |
| **001** | `global_medicine_categories` | Pharmacological classifications (Analgesics, Antibiotics, etc.) |
| **001** | `global_lab_tests` | Master diagnostic lab test directory with normal ranges |
| **002** | `roles` | 5 System Roles (Super Admin, Hospital Admin, Doctor, Staff, Patient) |
| **002** | `users` | User credentials, status, tokens, and verification audit |
| **002** | `password_resets` | Time-expiring password reset tokens |
| **003** | `hospitals` | Hospital tenant master with contact and address details |
| **003** | `hospital_admin_assignments` | M:N association mapping Hospital Admins to hospital tenants |
| **004** | `hospital_departments` | Hospital-level departments selected from Global Dept Master |
| **004** | `hospital_designations` | Custom or mapped designations per department |
| **004** | `doctor_profiles` | Medical license, specialization, fees, and department links |
| **004** | `doctor_schedules` | Day-wise consultation slots, timing, and max patient capacity |
| **004** | `hospital_staff_profiles` | Reception, Pharmacy, Lab Tech, Nurse, and Employee codes |
| **005** | `patients` | Patient demographics with hospital-wise UHID uniqueness |
| **005** | `patient_allergies` | Longitudinal allergy tracking (Mild, Moderate, Severe) |
| **005** | `patient_chronic_conditions` | Chronic illnesses, diagnosis year, and treatment notes |
| **005** | `patient_current_medicines` | Active ambulatory medicines taken prior to visits |
| **005** | `patient_vitals` | BP, Pulse, Temp, SpO2, Resp Rate, Weight, Height, and BMI |
| **005** | `patient_medical_history` | Surgical, inpatient, and clinical historical logs |
| **006** | `appointments` | Appointment booking, token allocation, and 9-stage lifecycle |
| **006** | `appointment_reschedule_history` | Immutable audit trail for rescheduled appointments |
| **007** | `hospital_wards` | Wards categorized by type (General, Semi-Private, ICU, etc.) |
| **007** | `beds` | Bed inventory with availability status and daily charge |
| **007** | `bed_assignments` | Inpatient bed allocation history with active occupancy flags |
| **008** | `hospital_medicine_categories` | Hospital pharmacy category mapping |
| **008** | `medicines` | Medicine brand/generic master with unique SKU per hospital |
| **008** | `medicine_inventory` | Batch numbers, expiry dates, unit cost, and non-negative stock |
| **008** | `prescriptions` | Electronic prescriptions authored by doctors |
| **008** | `prescription_items` | Prescription line items (Dosage, frequency, duration, qty) |
| **008** | `pharmacy_bills` | Decoupled pharmacy billing counter and invoice generator |
| **008** | `pharmacy_bill_items` | Dispensed quantities deducted directly from inventory batches |
| **008** | `pharmacy_payments` | Cash and UPI payment reconciliation records |
| **009** | `patient_admissions` | Inpatient admissions (Emergency/Planned) and discharge records |
| **009** | `doctor_daily_rounds` | Inpatient rounds (Morning, Evening, Emergency, Specialist) |
| **010** | `consultation_bills` | Outpatient OPD consultation bills (CASH / UPI_GPAY) |
| **011** | `hospital_lab_tests` | Hospital-specific diagnostic test pricing and availability |
| **011** | `patient_lab_tests` | Diagnostic lab test orders and workflow status |
| **011** | `lab_reports` | Lab results JSON, pathologist verification, and PDF report URL |
| **012** | `notification_records` | In-app user notifications with read tracking |
| **012** | `email_notification_tracking` | Outbound email queue and delivery status |
| **012** | `account_activity_logs` | Immutable audit logs for compliance and security forensics |

---

## 3. Hospital-Wise Data Isolation Design

Multi-tenancy is enforced through logical relational partitioning:

1. **Foreign Key Scoping:**
   Every business entity table contains `hospital_id INT NOT NULL` referencing `hospitals(id)` with `ON DELETE CASCADE`.
2. **Compound Unique Keys:**
   Identifiers that must be unique within a hospital (UHID, Staff Employee Code, Ward Names, Medicine SKUs, Bill Numbers, Admission Numbers) utilize compound unique constraints:
   - Patients: `UNIQUE KEY uq_hospital_uhid (hospital_id, uhid)`
   - Staff: `UNIQUE KEY uq_hosp_emp_code (hospital_id, employee_code)`
   - Wards: `UNIQUE KEY uq_hospital_ward_name (hospital_id, name)`
   - Medicines: `UNIQUE KEY uq_hosp_medicine_sku (hospital_id, sku)`
   - Consultation Bills: `UNIQUE KEY uq_hosp_consultation_bill_no (hospital_id, bill_number)`
   - Pharmacy Bills: `UNIQUE KEY uq_hospital_pharmacy_bill_no (hospital_id, bill_number)`
   - IPD Admissions: `UNIQUE KEY uq_hosp_admission_number (hospital_id, admission_number)`
3. **Backend Middleware Enforcement:**
   All incoming requests to the API Gateway will resolve `req.hospitalId` from JWT tokens and enforce tenant filters across all `SELECT`, `INSERT`, `UPDATE`, and `DELETE` queries.

---

## 4. Patient UHID Design and Uniqueness Rules

- **Format:** `UHID-YYYY-XXXXXX` (or configurable prefix per hospital, e.g., `HOSP01-UHID-2026-00012`).
- **Uniqueness Boundary:** Enforced **strictly within the hospital tenant** via:
  ```sql
  CONSTRAINT uq_hospital_uhid UNIQUE (hospital_id, uhid)
  ```
- **Rationale:** Different hospital tenants may generate sequential IDs independently without risking cross-hospital collision.

---

## 5. Appointment Double-Booking & Bed Occupancy Rules

### Appointment Double-Booking Prevention:
1. `appointments` table contains:
   ```sql
   CONSTRAINT uq_doctor_date_token UNIQUE (doctor_id, appointment_date, token_number)
   ```
2. Schedule slot index:
   ```sql
   INDEX idx_app_doc_schedule (doctor_id, appointment_date, appointment_time)
   ```
   *Active appointments for a doctor during an overlapping time window are validated before insert.*

### Active Bed Occupancy Constraint:
1. `beds` table maintains real-time operational status: `status ENUM('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')`.
2. `bed_assignments` tracks longitudinal allocations:
   ```sql
   INDEX idx_bedassign_active (bed_id, is_active)
   ```
   *When a bed is assigned, `beds.status` is updated to `OCCUPIED` and `bed_assignments.is_active` is set to `TRUE`. Upon discharge or bed transfer, `is_active` is set to `FALSE` and `assigned_to` timestamp is finalized.*

---

## 6. Medicine Inventory and Stock Protection Rules

1. **Non-Negative Stock Constraint:**
   ```sql
   CONSTRAINT chk_stock_non_negative CHECK (quantity_in_stock >= 0)
   ```
   *MySQL 8.0 will reject any dispensing transaction attempting to decrement stock below zero.*
2. **Expiry Date Tracking:**
   `medicine_inventory.expiry_date` is indexed. The pharmacy dispensing service queries `WHERE expiry_date > CURDATE() AND quantity_in_stock > 0 ORDER BY expiry_date ASC` (First-Expiry-First-Out / FEFO).
3. **Decoupled Workflows:**
   Authoring a prescription in the Doctor Panel (`prescriptions`) creates clinical orders without touching pharmacy inventory. Stock decrement occurs only when the Hospital Staff Pharmacist dispenses items via `pharmacy_bills` and `pharmacy_bill_items`.

---

## 8. Consultation & Follow-Up Schema (Task 11)

Migration `014_create_consultation_and_followup_tables.sql` introduced core OPD consultation tables:

1. **`consultations` Table:**
   - Linked to `appointments(id)` (1-to-1 via `UNIQUE (appointment_id)`), `hospitals(id)`, `patients(id)`, and `doctor_profiles(id)`.
   - Clinical fields: `blood_pressure VARCHAR(20)`, `blood_pressure_systolic INT`, `blood_pressure_diastolic INT`, `temperature_f DECIMAL(4, 1)`, `spo2_percentage INT`, `heart_rate INT`.
   - Mandatory observation: `clinical_description TEXT NOT NULL`.
   - Condition enum: `patient_condition ENUM('Stable', 'Critical', 'Improving', 'Ready for Discharge') NOT NULL DEFAULT 'Stable'`.
   - General advice: `notes TEXT NULL`.

2. **`follow_ups` Table:**
   - Stores follow-up scheduling records linked to `consultations(id)`, `original_appointment_id`, and `follow_up_appointment_id`.
   - Newly created follow-up appointments default to `CONFIRMED` in `appointments` with `appointment_type = 'FOLLOW_UP'` and `parent_appointment_id` referencing the original appointment.

3. **Prescription Linking:**
   - `prescriptions` references `consultation_id INT NULL` (`fk_rx_consultation`).
   - `prescription_items` includes `meal_timing ENUM('BEFORE_MEAL', 'AFTER_MEAL', 'WITH_MEAL', 'ANYTIME') NOT NULL DEFAULT 'AFTER_MEAL'`.


