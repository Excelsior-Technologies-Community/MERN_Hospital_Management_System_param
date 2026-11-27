-- ============================================================================
-- Seeder 001: Initial System-Level Master Records
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Seeds essential system roles, global departments, global designations,
--              global medicine categories, master laboratory tests, and baseline countries.
-- NOTE: Does NOT insert any fake hospitals, doctors, staff, or patients.
-- ============================================================================

-- 1. System Roles
INSERT INTO roles (id, code, name, description) VALUES
(1, 'SUPER_ADMIN', 'Super Administrator', 'Global SaaS platform administrator with multi-tenant oversight'),
(2, 'HOSPITAL_ADMIN', 'Hospital Administrator', 'Administrative manager for an individual hospital tenant'),
(3, 'DOCTOR', 'Doctor / Medical Practitioner', 'Clinical consultant handling appointments, OPD, IPD, and prescriptions'),
(4, 'STAFF', 'Hospital Staff', 'Operational staff (Reception, Pharmacy, Laboratory, Nursing, Billing)'),
(5, 'PATIENT', 'Patient', 'Public user / registered patient portal access')
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

-- 2. Global Departments Master
INSERT INTO global_departments (id, code, name, description, is_active) VALUES
(1, 'OPD', 'Outpatient Department', 'General and specialist outpatient consultation services', TRUE),
(2, 'IPD', 'Inpatient Department', 'Inpatient ward admission, observation, and critical care', TRUE),
(3, 'EMERGENCY', 'Emergency & Trauma', '24/7 acute trauma and emergency resuscitation care', TRUE),
(4, 'CARDIOLOGY', 'Cardiology', 'Heart and cardiovascular system care', TRUE),
(5, 'ORTHOPEDICS', 'Orthopedics', 'Musculoskeletal and fracture management', TRUE),
(6, 'PEDIATRICS', 'Pediatrics & Neonatology', 'Child health and neonatal medical care', TRUE),
(7, 'GYNECOLOGY', 'Obstetrics & Gynecology', 'Maternity, prenatal, and women reproductive health', TRUE),
(8, 'NEUROLOGY', 'Neurology & Neurosurgery', 'Brain, spinal cord, and nervous system disorders', TRUE),
(9, 'PATHOLOGY', 'Pathology & Laboratory', 'Clinical diagnostic lab investigations and specimen testing', TRUE),
(10, 'PHARMACY', 'Hospital Pharmacy', 'Medicinal dispensing, drug inventory, and compounding', TRUE),
(11, 'RADIOLOGY', 'Radiology & Imaging', 'Diagnostic X-Ray, Ultrasound, CT, and MRI imaging', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

-- 3. Global Designations Master
INSERT INTO global_designations (id, global_department_id, code, title, description, is_active) VALUES
(1, NULL, 'CMO', 'Chief Medical Officer', 'Head of clinical hospital governance', TRUE),
(2, NULL, 'SR_CONSULTANT', 'Senior Consultant', 'Senior specialist doctor', TRUE),
(3, NULL, 'CONSULTANT', 'Consultant Physician', 'Specialist consulting practitioner', TRUE),
(4, NULL, 'RESIDENT_DOCTOR', 'Resident Medical Officer', 'On-duty ward and emergency medical doctor', TRUE),
(5, NULL, 'HEAD_NURSE', 'Nursing Superintendent', 'Inpatient ward nursing supervisor', TRUE),
(6, NULL, 'STAFF_NURSE', 'Registered Staff Nurse', 'Patient bedside nursing and vitals care', TRUE),
(7, 10, 'CHIEF_PHARMACIST', 'Chief Pharmacist', 'Head of pharmacy procurement and operations', TRUE),
(8, 10, 'DISPENSING_PHARMACIST', 'Pharmacist', 'Prescription dispensation and inventory stock keeping', TRUE),
(9, 9, 'SR_LAB_TECH', 'Senior Laboratory Technologist', 'Head of clinical pathology and diagnostic testing', TRUE),
(10, 9, 'LAB_TECHNICIAN', 'Medical Lab Technician', 'Sample collection and diagnostic report entry', TRUE),
(11, NULL, 'FRONT_DESK', 'Receptionist', 'Patient registration, appointment check-in, token generation', TRUE),
(12, NULL, 'BILLING_EXEC', 'Billing & Accounts Executive', 'OPD consultation billing, pharmacy cash counter, and IPD billing', TRUE)
ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description);

-- 4. Global Medicine Categories
INSERT INTO global_medicine_categories (id, code, name, description, is_active) VALUES
(1, 'ANALGESIC', 'Analgesics & Antipyretics', 'Pain and fever relief medications', TRUE),
(2, 'ANTIBIOTIC', 'Antibiotics & Antimicrobials', 'Bacterial infection treatment medications', TRUE),
(3, 'ANTIHYPERTENSIVE', 'Antihypertensives', 'Blood pressure regulation drugs', TRUE),
(4, 'ANTIDIABETIC', 'Antidiabetics', 'Insulin and oral glycemic regulation drugs', TRUE),
(5, 'ANTIHISTAMINE', 'Antihistamines', 'Allergy and hypersensitivity management', TRUE),
(6, 'GASTROINTESTINAL', 'Gastrointestinal & Antacids', 'Acid reflux, ulcer, and digestive tract medications', TRUE),
(7, 'RESPIRATORY', 'Respiratory & Bronchodilators', 'Asthma and respiratory distress therapies', TRUE),
(8, 'VITAMINS', 'Vitamins & Nutritional Supplements', 'Multivitamins, iron, calcium, and mineral supplements', TRUE),
(9, 'IV_FLUIDS', 'Intravenous Fluids & Electrolytes', 'Normal saline, Ringer lactate, and dextrose infusions', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

-- 5. Global Master Laboratory Tests
INSERT INTO global_lab_tests (id, test_code, test_name, category, sample_type, normal_range, units, default_turnaround_hours, is_active) VALUES
(1, 'CBC', 'Complete Blood Count', 'Hematology', 'Whole Blood (EDTA)', 'WBC: 4,000-11,000; RBC: 4.5-5.9; Hb: 13.5-17.5', 'cells/mcL, g/dL', 6, TRUE),
(2, 'FBS', 'Fasting Blood Sugar', 'Biochemistry', 'Fluoride Plasma', '70 - 99', 'mg/dL', 4, TRUE),
(3, 'PPBS', 'Post Prandial Blood Sugar', 'Biochemistry', 'Fluoride Plasma', 'Less than 140', 'mg/dL', 4, TRUE),
(4, 'HBA1C', 'Glycated Hemoglobin (HbA1c)', 'Biochemistry', 'Whole Blood (EDTA)', 'Non-diabetic: < 5.7%; Pre-diabetic: 5.7-6.4%', '%', 8, TRUE),
(5, 'LIPID', 'Lipid Profile', 'Biochemistry', 'Serum', 'Cholesterol: < 200; Triglycerides: < 150; HDL: > 40; LDL: < 100', 'mg/dL', 12, TRUE),
(6, 'LFT', 'Liver Function Test', 'Biochemistry', 'Serum', 'Bilirubin Total: 0.2-1.2; SGOT: 5-40; SGPT: 7-56; Alk Phos: 44-147', 'U/L, mg/dL', 12, TRUE),
(7, 'KFT', 'Kidney Function Test', 'Biochemistry', 'Serum', 'Urea: 15-40; Creatinine: 0.6-1.2; Uric Acid: 3.5-7.2', 'mg/dL', 12, TRUE),
(8, 'THYROID', 'Thyroid Profile (T3, T4, TSH)', 'Endocrinology', 'Serum', 'TSH: 0.4-4.0; Total T3: 80-200; Total T4: 5.0-12.0', 'uIU/mL, ng/dL, ug/dL', 24, TRUE),
(9, 'URINE_RE', 'Urine Routine Examination', 'Clinical Pathology', 'Midstream Urine', 'Color: Pale Yellow; Protein: Nil; Glucose: Nil; Pus cells: 0-5', 'HPF', 4, TRUE),
(10, 'CHEST_XRAY', 'Chest X-Ray PA View', 'Radiology', 'Imaging', 'Lungs clear, cardiac silhouette normal', 'N/A', 2, TRUE),
(11, 'ECG', 'Electrocardiogram 12-Lead', 'Cardiology', 'Electrophysiology', 'Normal sinus rhythm, HR 60-100 bpm', 'N/A', 1, TRUE)
ON DUPLICATE KEY UPDATE test_name = VALUES(test_name), normal_range = VALUES(normal_range);

-- 6. Baseline Countries
INSERT INTO countries (id, code, name, phone_code, is_active) VALUES
(1, 'IN', 'India', '+91', TRUE),
(2, 'US', 'United States', '+1', TRUE),
(3, 'GB', 'United Kingdom', '+44', TRUE),
(4, 'CA', 'Canada', '+1', TRUE),
(5, 'AU', 'Australia', '+61', TRUE),
(6, 'AE', 'United Arab Emirates', '+971', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name), phone_code = VALUES(phone_code);

