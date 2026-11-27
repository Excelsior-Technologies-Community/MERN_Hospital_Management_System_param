# Hospital Management System (HMS)

A multi-tenant, enterprise-grade Hospital Management System architecture supporting 5 dedicated user-facing client applications and a centralized backend API.

---

## 1. Approved Port Mapping

| Application | Role / Description | Port | Tech Stack |
|:---|:---|:---:|:---|
| **Patient Website / Portal** | Public hospital website, doctor directory, online booking, patient portal | `3000` | React + Vite (JS) |
| **Super Admin Panel** | SaaS platform governance, hospital onboarding, subscription tiers | `3001` | React + Vite (JS) |
| **Hospital Admin Panel** | Hospital-level masters, departments, doctor/staff onboarding, rate cards | `3002` | React + Vite (JS) |
| **Doctor Panel** | Clinical consultation desk, OPD queue, e-prescriptions, lab test orders | `3003` | React + Vite (JS) |
| **Hospital Staff Panel** | OPD check-in & token generation, pharmacy, laboratory, billing desk, IPD | `3004` | React + Vite (JS) |
| **Backend API** | Central REST API, MySQL 8.0 connectivity, multi-tenant middleware | `5000` | Node.js + Express (JS) |

---

## 2. Monorepo Structure

```
Hospital_Management_System/
│
├── apps/
│   ├── backend-api/         # Node.js + Express REST API (Port 5000)
│   ├── patient-portal/      # React + Vite Patient Portal (Port 3000)
│   ├── super-admin/         # React + Vite Super Admin Panel (Port 3001)
│   ├── hospital-admin/      # React + Vite Hospital Admin Panel (Port 3002)
│   ├── doctor-panel/        # React + Vite Doctor Panel (Port 3003)
│   └── staff-panel/         # React + Vite Staff Panel (Port 3004)
│
├── packages/
│   ├── shared-ui/           # Reusable light-theme React UI components
│   ├── shared-utils/        # Shared JavaScript utilities (formatters, validators)
│   └── shared-config/       # Shared port numbers, roles, constants
│
├── database/
│   ├── migrations/          # Versioned MySQL 8.0 migration scripts
│   └── seeders/             # Baseline seed data
│
├── docs/                    # Architecture and workflow documentation
├── scripts/                 # Health checks and operational scripts
├── .gitignore
├── package.json             # Root npm workspaces configuration
└── README.md
```

---

## 3. Prerequisites

- **Node.js**: `v20.x` or higher
- **npm**: `v10.x` or higher
- **MySQL Server**: `8.0` (Running on port `3306`)

---

## 4. Installation & Setup

### 4.1 Install Dependencies
From the repository root:
```bash
npm install
```

### 4.2 Database Configuration
1. Ensure MySQL 8.0 is running on your machine:
   - Host: `localhost`
   - Port: `3306`
2. Create the database:
   ```sql
   CREATE DATABASE IF NOT EXISTS hospital_management_db
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   ```
3. Configure credentials in `apps/backend-api/.env`:
   ```env
   PORT=5000
   NODE_ENV=development
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=hospital_management_db
   DB_CONNECTION_LIMIT=10
   ```

---

## 5. Running the Applications

### 5.1 Run All Applications Simultaneously
```bash
npm run dev:all
```
*This starts all 6 applications concurrently on their approved ports (3000–3004, 5000).*

### 5.2 Run Applications Individually

| Command | Action |
|:---|:---|
| `npm run dev:backend` | Starts Backend API on `http://localhost:5000` |
| `npm run dev:patient` | Starts Patient Portal on `http://localhost:3000` |
| `npm run dev:super-admin` | Starts Super Admin Panel on `http://localhost:3001` |
| `npm run dev:hospital-admin`| Starts Hospital Admin Panel on `http://localhost:3002` |
| `npm run dev:doctor` | Starts Doctor Panel on `http://localhost:3003` |
| `npm run dev:staff` | Starts Hospital Staff Panel on `http://localhost:3004` |

---

## 6. Verification & Health Checks

### Test Backend Health
```bash
npm run health-check
```
Or via HTTP GET:
```bash
curl http://localhost:5000/api/health
```

### Test MySQL Database Connectivity
```bash
npm run test:db
```

### Build All Frontend Applications
```bash
npm run build:all
```

---

## 7. Portal Access & Demo Login Credentials

The Hospital Management System includes 5 dedicated client applications tailored for specific hospital roles. Below are the verified demo credentials, access URLs, and operational capabilities for each portal.

### Quick Reference Credentials Table

| Portal / Client Application | URL & Port | Role / Staff Type | Email Address | Password | Default Assigned Hospital |
|:---|:---:|:---|:---|:---|:---|
| **Patient Website / Portal** | [`http://localhost:3000`](http://localhost:3000) | `PATIENT` | `patient@hms.local` | `Patient@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Super Admin Panel** | [`http://localhost:3001`](http://localhost:3001) | `SUPER_ADMIN` | `superadmin@hms.local` | `SuperAdmin@2026` | *Global SaaS Scope (All Hospitals)* |
| **Hospital Admin Panel** | [`http://localhost:3002`](http://localhost:3002) | `HOSPITAL_ADMIN` | `admin@apex.hospital` | `HospitalAdmin@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Doctor Panel** | [`http://localhost:3003`](http://localhost:3003) | `DOCTOR` | `doctor@apex.hospital` | `Doctor@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Hospital Staff Panel** *(Pharmacist)* | [`http://localhost:3004`](http://localhost:3004) | `STAFF` (`PHARMACIST`) | `pharmacist@apex.hospital` | `Pharmacist@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Hospital Staff Panel** *(Receptionist)* | [`http://localhost:3004`](http://localhost:3004) | `STAFF` (`RECEPTIONIST`) | `receptionist@apex.hospital` | `Receptionist@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Hospital Staff Panel** *(Staff Nurse)* | [`http://localhost:3004`](http://localhost:3004) | `STAFF` (`NURSE`) | `nurse@apex.hospital` | `Nurse@2026` | Apex Multispeciality Hospital (`APEX001`) |
| **Hospital Staff Panel** *(Lab Technician)* | [`http://localhost:3004`](http://localhost:3004) | `STAFF` (`LAB_TECHNICIAN`) | `labtech@apex.hospital` | `LabTech@2026` | Apex Multispeciality Hospital (`APEX001`) |

> **Note on Seeding Demo Accounts:**
> To provision or refresh all standard demo accounts with these exact credentials, run:
> ```bash
> npm run seed:demo
> ```

---

### Detailed Portal Breakdown & Key Features

#### 1. Patient Portal (`http://localhost:3000`)
- **Login Credentials:** `patient@hms.local` / `Patient@2026`
- **Primary Role:** Registered Patient (`UHID: UHID-APEX-1001`, Patient: Rahul Sharma)
- **Key Modules & Features:**
  - **Doctor Directory & OPD Booking:** Search hospital doctors by department, view consultation fees, select time slots, and book appointments (supports both Cash and UPI / GPay).
  - **Appointment Management:** View upcoming and past appointments, download token slips, reschedule bookings, or cancel appointments.
  - **Consultation & Prescription History:** Access past medical diagnoses, physician clinical notes, and digital e-prescriptions.
  - **Laboratory Reports:** View ordered lab investigations and download diagnostic reports once verified.
  - **Pharmacy & Medicine Lifecycle:** Longitudinal tracking across all 4 medicine stages (Prescribed, Purchased, Dispensed, and Refunded) with itemized receipts.
  - **Consultation Bills:** View and print paid consultation fee receipts (pending cash bills unlock automatically once confirmed at reception).
  - **IPD Inpatient Admissions:** View historical and active hospital admission records, allocated ward/bed numbers, and attending doctors.
  - **Self-Registration:** New patients can also register directly from the portal's "Create an Account" page.

#### 2. Super Admin Panel (`http://localhost:3001`)
- **Login Credentials:** `superadmin@hms.local` / `SuperAdmin@2026`
- **Primary Role:** System Super Administrator (Multi-Tenant Platform Owner)
- **Key Modules & Features:**
  - **Hospital Onboarding & Management:** Provision new hospitals, edit hospital tenant details, and activate/suspend hospital subscriptions.
  - **Hospital Admin Provisioning:** Create initial Hospital Administrator credentials for newly onboarded hospitals.
  - **Global Master Data Management:** Configure global departments, designations, laboratory diagnostic test catalogs, and medicine categories.
  - **Platform Audit & Security Logs:** Monitor cross-tenant platform health, authentication attempts, and tenant isolation metrics.

#### 3. Hospital Admin Panel (`http://localhost:3002`)
- **Login Credentials:** `admin@apex.hospital` / `HospitalAdmin@2026`
- **Primary Role:** Hospital Administrator (Tenant: Apex Multispeciality Hospital)
- **Key Modules & Features:**
  - **Hospital Operations Dashboard:** Real-time metrics for daily appointments, active consultations, bed occupancy, pharmacy transactions, and revenue.
  - **Department & Doctor Management:** Map hospital departments, onboard attending physicians, set doctor consultation fees, and configure weekly OPD schedules.
  - **Staff Onboarding & Role Assignments:** Onboard hospital staff members and assign designations (Pharmacist, Receptionist, Nurse, Lab Tech).
  - **Ward & Bed Infrastructure:** Configure inpatient wards, rooms, bed types (General, Semi-Private, ICU), daily bed charges, and occupancy status.
  - **Pharmacy Management & Dashboard:** Overview of pharmacy dispensing metrics, critical low-stock alerts, medicine master catalog, batch inventory, and process pharmacy refunds.
  - **Consultation Billing Desk:** Real-time consultation fee settlement records, revenue breakdown, and payment status tracking.

#### 4. Doctor Panel (`http://localhost:3003`)
- **Login Credentials:** `doctor@apex.hospital` / `Doctor@2026`
- **Primary Role:** Attending Physician / Consultant (`Dr. Rajesh Sharma` - Cardiology & General Medicine)
- **Key Modules & Features:**
  - **Daily OPD Queue:** Real-time queue of confirmed patient appointments with allocated token numbers.
  - **Clinical Consultation Desk:** Complete patient consultations with vital signs (BP, Pulse, Temperature, SpO2), symptoms, clinical diagnosis, and treatment plan.
  - **E-Prescription Management:** Prescribe hospital-catalog medicines with exact dosages, frequency, duration, and clinical instructions.
  - **Laboratory Orders:** Order diagnostic tests (e.g., CBC, Lipid Profile, Chest X-Ray) directly from the consultation workspace.
  - **Follow-Up Scheduling:** Schedule automated follow-up appointments with token assignment.
  - **IPD Patient Daily Rounds:** Conduct inpatient clinical rounds, record daily condition updates, vitals charts, and inpatient prescription sheets.

#### 5. Hospital Staff Panel (`http://localhost:3004`)
The Staff Panel dynamically adapts its features based on the logged-in staff member's designation:

##### A. Pharmacist (`pharmacist@apex.hospital` / `Pharmacist@2026`)
- **Role Designation:** `STAFF` with `PHARMACIST` designation.
- **Features:** Complete Pharmacy Lifecycle access:
  - **Doctor Prescriptions Queue:** Review active electronic prescriptions awaiting dispensing.
  - **Pharmacy Billing & Counter Sales:** Generate itemized pharmacy bills with batch selection, discounts, and 12% GST calculation.
  - **Payment & Dispensing Desk:** Collect cash/card/UPI payments and trigger atomic inventory stock decrement upon dispensing.
  - **Medicine Stock & Batches:** Manage batch inventory, monitor expiry dates, and review reorder levels.
  - **Transaction History & Receipts:** Query past pharmacy transactions with search, date filters, and printable receipts.
  - **Refund Audit History:** View hospital refund records and return histories.

##### B. Receptionist (`receptionist@apex.hospital` / `Receptionist@2026`)
- **Role Designation:** `STAFF` with `RECEPTIONIST` designation.
- **Features:** Front Desk Operations:
  - **Walk-in Appointment Booking:** Register walk-in patients and allocate sequential OPD tokens.
  - **Patient Check-In:** Mark patient arrival and update queue status.
  - **Cash Billing Confirmation:** Receive cash payments for doctor consultation fees at the reception desk, which immediately unlocks completed receipts for patients.

##### C. Staff Nurse (`nurse@apex.hospital` / `Nurse@2026`)
- **Role Designation:** `STAFF` with `NURSE` designation.
- **Features:** Inpatient Care:
  - **IPD Admission Intake:** Process emergency and doctor-recommended inpatient admissions.
  - **Bed Management & Transfers:** Allocate beds, transfer patients between wards/rooms, and monitor bed occupancy.
  - **Patient Vitals & Rounds Support:** Record periodic patient vitals and assist attending doctors during daily patient rounds.

##### D. Laboratory Technician (`labtech@apex.hospital` / `LabTech@2026`)
- **Role Designation:** `STAFF` with `LAB_TECHNICIAN` designation.
- **Features:** Diagnostic Laboratory Services:
  - **Test Order Queue:** Process diagnostic test orders placed by doctors during consultations.
  - **Sample Collection:** Log biological sample collection status.
  - **Results Entry & Report Generation:** Enter measured values against normal ranges, record pathologist impressions, and finalize digital diagnostic reports.



