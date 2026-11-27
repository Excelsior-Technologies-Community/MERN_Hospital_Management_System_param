-- ============================================================================
-- Seeder 002: States and Cities Master Records
-- Engine: MySQL 8.0 (InnoDB, utf8mb4)
-- Description: Standard states and major cities for India, United States, UK, and UAE
--              for location selection in hospital profiles.
-- ============================================================================

-- 1. States for India (country_id = 1)
INSERT INTO states (country_id, code, name, is_active) VALUES
(1, 'DL', 'Delhi', TRUE),
(1, 'MH', 'Maharashtra', TRUE),
(1, 'KA', 'Karnataka', TRUE),
(1, 'TG', 'Telangana', TRUE),
(1, 'TN', 'Tamil Nadu', TRUE),
(1, 'GJ', 'Gujarat', TRUE),
(1, 'WB', 'West Bengal', TRUE),
(1, 'KL', 'Kerala', TRUE),
(1, 'UP', 'Uttar Pradesh', TRUE),
(1, 'RJ', 'Rajasthan', TRUE),
(1, 'HR', 'Haryana', TRUE),
(1, 'PB', 'Punjab', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 2. States for United States (country_id = 2)
INSERT INTO states (country_id, code, name, is_active) VALUES
(2, 'CA', 'California', TRUE),
(2, 'NY', 'New York', TRUE),
(2, 'TX', 'Texas', TRUE),
(2, 'FL', 'Florida', TRUE),
(2, 'IL', 'Illinois', TRUE),
(2, 'WA', 'Washington', TRUE),
(2, 'MA', 'Massachusetts', TRUE),
(2, 'PA', 'Pennsylvania', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 3. States / Regions for United Kingdom (country_id = 3)
INSERT INTO states (country_id, code, name, is_active) VALUES
(3, 'ENG', 'England', TRUE),
(3, 'SCT', 'Scotland', TRUE),
(3, 'WLS', 'Wales', TRUE),
(3, 'NIR', 'Northern Ireland', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 4. Emirates for United Arab Emirates (country_id = 6)
INSERT INTO states (country_id, code, name, is_active) VALUES
(6, 'DXB', 'Dubai', TRUE),
(6, 'AUH', 'Abu Dhabi', TRUE),
(6, 'SHJ', 'Sharjah', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Helper variables & Cities insertion:
-- Delhi
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'New Delhi' AS name UNION ALL
    SELECT 'North Delhi' UNION ALL
    SELECT 'South Delhi' UNION ALL
    SELECT 'West Delhi' UNION ALL
    SELECT 'Dwarka'
) c
WHERE s.country_id = 1 AND s.code = 'DL'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Maharashtra
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Mumbai' AS name UNION ALL
    SELECT 'Pune' UNION ALL
    SELECT 'Nagpur' UNION ALL
    SELECT 'Nashik' UNION ALL
    SELECT 'Thane' UNION ALL
    SELECT 'Navi Mumbai' UNION ALL
    SELECT 'Aurangabad'
) c
WHERE s.country_id = 1 AND s.code = 'MH'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Karnataka
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Bengaluru' AS name UNION ALL
    SELECT 'Mysuru' UNION ALL
    SELECT 'Mangaluru' UNION ALL
    SELECT 'Hubballi' UNION ALL
    SELECT 'Belagavi'
) c
WHERE s.country_id = 1 AND s.code = 'KA'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Telangana
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Hyderabad' AS name UNION ALL
    SELECT 'Secunderabad' UNION ALL
    SELECT 'Warangal' UNION ALL
    SELECT 'Nizamabad' UNION ALL
    SELECT 'Karimnagar'
) c
WHERE s.country_id = 1 AND s.code = 'TG'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Tamil Nadu
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Chennai' AS name UNION ALL
    SELECT 'Coimbatore' UNION ALL
    SELECT 'Madurai' UNION ALL
    SELECT 'Tiruchirappalli' UNION ALL
    SELECT 'Salem'
) c
WHERE s.country_id = 1 AND s.code = 'TN'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Gujarat
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Ahmedabad' AS name UNION ALL
    SELECT 'Surat' UNION ALL
    SELECT 'Vadodara' UNION ALL
    SELECT 'Rajkot' UNION ALL
    SELECT 'Gandhinagar'
) c
WHERE s.country_id = 1 AND s.code = 'GJ'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- West Bengal
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Kolkata' AS name UNION ALL
    SELECT 'Howrah' UNION ALL
    SELECT 'Durgapur' UNION ALL
    SELECT 'Siliguri' UNION ALL
    SELECT 'Asansol'
) c
WHERE s.country_id = 1 AND s.code = 'WB'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Kerala
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Thiruvananthapuram' AS name UNION ALL
    SELECT 'Kochi' UNION ALL
    SELECT 'Kozhikode' UNION ALL
    SELECT 'Thrissur' UNION ALL
    SELECT 'Kollam'
) c
WHERE s.country_id = 1 AND s.code = 'KL'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Uttar Pradesh
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Lucknow' AS name UNION ALL
    SELECT 'Noida' UNION ALL
    SELECT 'Kanpur' UNION ALL
    SELECT 'Varanasi' UNION ALL
    SELECT 'Agra' UNION ALL
    SELECT 'Prayagraj' UNION ALL
    SELECT 'Ghaziabad'
) c
WHERE s.country_id = 1 AND s.code = 'UP'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Rajasthan
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Jaipur' AS name UNION ALL
    SELECT 'Jodhpur' UNION ALL
    SELECT 'Udaipur' UNION ALL
    SELECT 'Kota' UNION ALL
    SELECT 'Ajmer'
) c
WHERE s.country_id = 1 AND s.code = 'RJ'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Haryana
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Gurugram' AS name UNION ALL
    SELECT 'Faridabad' UNION ALL
    SELECT 'Panipat' UNION ALL
    SELECT 'Ambala' UNION ALL
    SELECT 'Karnal'
) c
WHERE s.country_id = 1 AND s.code = 'HR'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Punjab
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Ludhiana' AS name UNION ALL
    SELECT 'Amritsar' UNION ALL
    SELECT 'Jalandhar' UNION ALL
    SELECT 'Patiala' UNION ALL
    SELECT 'Mohali'
) c
WHERE s.country_id = 1 AND s.code = 'PB'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- California (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Los Angeles' AS name UNION ALL
    SELECT 'San Francisco' UNION ALL
    SELECT 'San Diego' UNION ALL
    SELECT 'San Jose' UNION ALL
    SELECT 'Sacramento'
) c
WHERE s.country_id = 2 AND s.code = 'CA'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- New York (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'New York City' AS name UNION ALL
    SELECT 'Buffalo' UNION ALL
    SELECT 'Rochester' UNION ALL
    SELECT 'Albany' UNION ALL
    SELECT 'Syracuse'
) c
WHERE s.country_id = 2 AND s.code = 'NY'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Texas (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Houston' AS name UNION ALL
    SELECT 'Dallas' UNION ALL
    SELECT 'Austin' UNION ALL
    SELECT 'San Antonio' UNION ALL
    SELECT 'Fort Worth'
) c
WHERE s.country_id = 2 AND s.code = 'TX'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Florida (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Miami' AS name UNION ALL
    SELECT 'Orlando' UNION ALL
    SELECT 'Tampa' UNION ALL
    SELECT 'Jacksonville' UNION ALL
    SELECT 'Tallahassee'
) c
WHERE s.country_id = 2 AND s.code = 'FL'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Illinois (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Chicago' AS name UNION ALL
    SELECT 'Aurora' UNION ALL
    SELECT 'Naperville' UNION ALL
    SELECT 'Rockford' UNION ALL
    SELECT 'Springfield'
) c
WHERE s.country_id = 2 AND s.code = 'IL'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Washington (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Seattle' AS name UNION ALL
    SELECT 'Spokane' UNION ALL
    SELECT 'Tacoma' UNION ALL
    SELECT 'Vancouver' UNION ALL
    SELECT 'Bellevue'
) c
WHERE s.country_id = 2 AND s.code = 'WA'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Massachusetts (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Boston' AS name UNION ALL
    SELECT 'Worcester' UNION ALL
    SELECT 'Cambridge' UNION ALL
    SELECT 'Springfield'
) c
WHERE s.country_id = 2 AND s.code = 'MA'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Pennsylvania (US)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Philadelphia' AS name UNION ALL
    SELECT 'Pittsburgh' UNION ALL
    SELECT 'Allentown' UNION ALL
    SELECT 'Erie'
) c
WHERE s.country_id = 2 AND s.code = 'PA'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- England (UK)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'London' AS name UNION ALL
    SELECT 'Manchester' UNION ALL
    SELECT 'Birmingham' UNION ALL
    SELECT 'Leeds' UNION ALL
    SELECT 'Liverpool'
) c
WHERE s.country_id = 3 AND s.code = 'ENG'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Scotland (UK)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Edinburgh' AS name UNION ALL
    SELECT 'Glasgow' UNION ALL
    SELECT 'Aberdeen' UNION ALL
    SELECT 'Dundee'
) c
WHERE s.country_id = 3 AND s.code = 'SCT'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Dubai (UAE)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Dubai City' AS name UNION ALL
    SELECT 'Deira' UNION ALL
    SELECT 'Jumeirah'
) c
WHERE s.country_id = 6 AND s.code = 'DXB'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Abu Dhabi (UAE)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Abu Dhabi City' AS name UNION ALL
    SELECT 'Al Ain' UNION ALL
    SELECT 'Madinat Zayed'
) c
WHERE s.country_id = 6 AND s.code = 'AUH'
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Sharjah (UAE)
INSERT INTO cities (state_id, name, is_active)
SELECT s.id, c.name, TRUE
FROM states s
CROSS JOIN (
    SELECT 'Sharjah City' AS name UNION ALL
    SELECT 'Khor Fakkan' UNION ALL
    SELECT 'Kalba'
) c
WHERE s.country_id = 6 AND s.code = 'SHJ'
ON DUPLICATE KEY UPDATE name = VALUES(name);
