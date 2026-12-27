INSERT INTO MANUFACTURERS VALUES
(1, 'Sun Pharma', 'Mumbai', 'LIC1001'),
(2, 'Cipla Ltd', 'Pune', 'LIC1002'),
(3, 'Dr Reddy Labs', 'Hyderabad', 'LIC1003'),
(4, 'Lupin Ltd', 'Mumbai', 'LIC1004'),
(5, 'Zydus Pharma', 'Ahmedabad', 'LIC1005');

INSERT INTO MEDICINE VALUES
(101, 'Paracetamol', 'Tablet', 1),
(102, 'Amoxicillin', 'Capsule', 2),
(103, 'Ibuprofen', 'Tablet', 1),
(104, 'Aspirin', 'Tablet', 3),
(105, 'Cetirizine', 'Tablet', 4),
(106, 'Metformin', 'Tablet', 5),
(107, 'Azithromycin', 'Capsule', 2),
(108, 'Dolo', 'Tablet', 1);

INSERT INTO BATCH VALUES
('B001', 101, '2025-01-01', '2027-01-01', MD5('B001')),  
('B002', 102, '2025-02-01', '2026-02-01', MD5('B002')), 
('B003', 103, '2025-03-01', CURDATE() + INTERVAL 20 DAY, MD5('B003')),
('B004', 104, '2025-01-10', '2026-12-01', MD5('B004')),
('B005', 105, '2025-02-10', '2025-06-10', MD5('B005')), 
('B006', 106, '2025-03-15', '2026-03-01', MD5('B006')),
('B007', 107, '2025-04-01', '2027-04-01', MD5('B007')),
('B008', 108, '2025-05-01', '2025-07-01', MD5('B008')), 
('B009', 101, '2025-06-01', '2027-06-01', MD5('B009')),
('B010', 102, '2025-07-01', '2026-08-01', MD5('B010'));


INSERT INTO STAKEHOLDER VALUES
(1, 'Sun Pharma Unit', 'Manufacturer', 'Mumbai'),
(2, 'ABC Distributor', 'Distributor', 'Delhi'),
(3, 'XYZ Pharmacy', 'Pharmacy', 'Noida'),
(4, 'MedPlus Distributor', 'Distributor', 'Chennai'),
(5, 'Apollo Pharmacy', 'Pharmacy', 'Bangalore'),
(6, 'HealthCare Hub', 'Pharmacy', 'Hyderabad'),
(7, 'Global Distributor', 'Distributor', 'Kolkata');

INSERT INTO INVENTORY VALUES
(1, 'B001', 1, 100, 'Available'),
(2, 'B002', 2, 50, 'Available'),
(3, 'B003', 1, 75, 'Available'),
(4, 'B004', 3, 60, 'Available'),
(5, 'B005', 4, 40, 'Available'),
(6, 'B006', 5, 30, 'Available'),
(7, 'B007', 6, 80, 'Available'),
(8, 'B008', 7, 55, 'Available'),
(9, 'B009', 1, 90, 'Available'),
(10, 'B010', 2, 45, 'Available');

INSERT INTO CUSTOMER VALUES
(1, 'Rahul Sharma', '9876543210'),
(2, 'Anita Verma', '9123456780'),
(3, 'Rohit Mehta', '9001112233'),
(4, 'Sneha Kapoor', '9112233445'),
(5, 'Aman Gupta', '9223344556'),
(6, 'Priya Nair', '9334455667');

CALL Record_Transfer(21, 'B004', 3, 4);
CALL Record_Transfer(22, 'B004', 4, 5);
CALL Record_Transfer(23, 'B005', 4, 6);
CALL Record_Transfer(24, 'B006', 5, 7);
CALL Record_Transfer(25, 'B007', 6, 5);
CALL Record_Transfer(26, 'B008', 7, 6);
CALL Record_Transfer(10, 'B002', 2, 3);

CALL Process_Sale(2, 'B004', 1, 5);
CALL Process_Sale(3, 'B005', 2, 6);
CALL Process_Sale(4, 'B006', 3, 7);


SELECT * FROM TRANSFER_LOG;
SELECT 
    T.BATCH_ID,
    S1.S_NAME AS SENDER,
    S2.S_NAME AS RECEIVER,
    T.TRANSFER_DATE
FROM TRANSFER_LOG T
JOIN STAKEHOLDER S1 ON T.SENDER_ID = S1.S_ID
JOIN STAKEHOLDER S2 ON T.RECEIVER_ID = S2.S_ID
WHERE T.BATCH_ID = 'B002';

SELECT BATCH_ID as valid_transfer_history_batch
FROM BATCH
WHERE BATCH_ID = 'B002'
AND BATCH_ID IN (
    SELECT BATCH_ID FROM TRANSFER_LOG
);

SELECT BATCH_ID, COUNT(*) AS TRANSFER_COUNT
FROM TRANSFER_LOG
GROUP BY BATCH_ID;

SELECT BATCH_ID, MAX(TRANSFER_DATE) AS LAST_TRANSFER
FROM TRANSFER_LOG
GROUP BY BATCH_ID;

SELECT BATCH_ID, MIN(TRANSFER_DATE) AS FIRST_TRANSFER
FROM TRANSFER_LOG
GROUP BY BATCH_ID;


SELECT BATCH_ID, COUNT(*) AS CNT
FROM INVENTORY
GROUP BY BATCH_ID
HAVING COUNT(*) >= 1;

CREATE VIEW VERIFIED_BATCHES AS
SELECT DISTINCT B.BATCH_ID, M.MED_NAME, B.EXPIRY_DATE
FROM BATCH B
JOIN MEDICINE M ON B.MED_ID = M.MED_ID
JOIN TRANSFER_LOG T ON B.BATCH_ID = T.BATCH_ID
WHERE B.EXPIRY_DATE >= CURDATE();
SELECT * FROM VERIFIED_BATCHES;

CREATE VIEW SUSPICIOUS_BATCHES AS
SELECT 
    R.BATCH_ID,
    B.EXPIRY_DATE,
    R.REASON,
    R.ALERT_TIME
FROM REGULATORY_ALERT R
JOIN BATCH B ON R.BATCH_ID = B.BATCH_ID;
SELECT * FROM SUSPICIOUS_BATCHES;

CREATE VIEW CURRENT_BATCH_LOCATIONS AS
SELECT 
    I.BATCH_ID,
    S.S_NAME AS CURRENT_LOCATION,
    S.S_TYPE,
    I.QUANTITY,
    I.INV_STATUS
FROM INVENTORY I
JOIN STAKEHOLDER S ON I.S_ID = S.S_ID;
SELECT * FROM CURRENT_BATCH_LOCATIONS;