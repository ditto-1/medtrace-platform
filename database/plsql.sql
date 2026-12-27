DROP FUNCTION IF EXISTS Generate_Hash;
DELIMITER $$
CREATE FUNCTION Generate_Hash(
	p_batch_id VARCHAR(10),
    p_sender INT,
    p_receiver INT,
    p_timestamp DATETIME,
    p_parent_hash VARCHAR(255)
)
RETURNS VARCHAR(255)
DETERMINISTIC
BEGIN 
	DECLARE v_hash VARCHAR(255);
    SET v_hash = MD5(CONCAT(
		p_batch_id,
        p_sender,
        p_receiver,
        p_timestamp,
        p_parent_hash
	));
    RETURN v_hash;
END$$
DELIMITER ;

DROP FUNCTION IF EXISTS Validate_Hash;
DELIMITER $$
CREATE FUNCTION Validate_Hash(
	p_batch_id VARCHAR(10),
    p_sender INT,
    p_receiver INT,
    p_timestamp DATETIME,
    p_parent_hash VARCHAR(255),
    p_given_hash VARCHAR(255)
)
RETURNS BOOLEAN
DETERMINISTIC
BEGIN
	DECLARE v_expected VARCHAR(255);
    DECLARE v_Expiry DATE;
    SET v_expected = Generate_Hash(
		p_batch_id,
        p_sender,
        p_receiver,
        p_timestamp,
        p_parent_hash
    );
    SELECT EXPIRY_DATE INTO v_expiry
    FROM BATCH
    WHERE BATCH_ID = p_batch_id;
    RETURN v_expected = p_given_hash AND v_expiry >= CURDATE();
END$$
DELIMITER ;

DROP PROCEDURE IF EXISTS Record_Transfer;
DELIMITER $$
CREATE PROCEDURE Record_Transfer(
	IN p_log_id INT,
    IN p_batch_id VARCHAR(10),
    IN p_sender INT,
    IN p_receiver INT
) 
BEGIN
	DECLARE v_parent_hash VARCHAR(255);
    DECLARE v_ts DATETIME;
    
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
		ROLLBACK;
        INSERT INTO REGULATORY_ALERT(BATCH_ID, REASON, ALERT_TIME)
        VALUES (
            p_batch_id,
            'Transfer failed or hash validation failed',
            NOW()
        );
        RESIGNAL;
	END;
    START TRANSACTION;
    SELECT S_ID, QUANTITY, INV_STATUS
	FROM INVENTORY
	WHERE BATCH_ID = p_batch_id
	FOR UPDATE;
    
    IF NOT EXISTS (
		SELECT 1 FROM INVENTORY
		WHERE BATCH_ID = p_batch_id
		AND S_ID = p_sender
		AND INV_STATUS = 'Available'
	) THEN
		SIGNAL SQLSTATE '45000'
		SET MESSAGE_TEXT = 'Sender does not own available batch';
	END IF;
    
    SET v_ts = NOW();
    
    IF EXISTS (
		SELECT 1 FROM INVENTORY
        WHERE BATCH_ID = p_batch_id
        AND INV_STATUS = 'Sold'
    ) THEN
		SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Cannot transfer sold batch';
	END IF;
    
    IF NOT EXISTS(
		SELECT 1 FROM BATCH WHERE BATCH_ID = p_batch_id
    ) THEN
		SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Invalid Batch ID';
	END IF;
    
    SELECT CURRENT_HASH INTO v_parent_hash
    FROM TRANSFER_LOG
    WHERE BATCH_ID = p_batch_id
    ORDER BY LOG_ID DESC
    LIMIT 1;
    
    IF v_parent_hash IS NULL THEN
		SELECT ROOT_HASH INTO v_parent_hash
        FROM BATCH
        WHERE BATCH_ID = p_batch_id;
	END IF;
    
    SAVEPOINT before_transfer;
    
    INSERT INTO TRANSFER_LOG
    VALUES (
		p_log_id,
        p_batch_id,
        p_sender,
        p_receiver,
        v_ts,
        v_parent_hash,
        NULL
	);
    
    UPDATE INVENTORY
    SET S_ID = p_receiver
    WHERE BATCH_ID = p_batch_id;
    
    COMMIT;
END$$
DELIMITER ;

DROP PROCEDURE IF EXISTS Process_Sale;
DELIMITER $$
CREATE PROCEDURE Process_Sale(
	IN p_sale_id INT,
    IN p_batch_id VARCHAR(10),
    IN p_cust_id INT,
    IN p_s_id INT
) 
BEGIN
	DECLARE v_date DATE;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
		ROLLBACK;
        INSERT INTO REGULATORY_ALERT(BATCH_ID, REASON, ALERT_TIME)
        VALUES(
            p_batch_id,
            'Sale failed or unauthorised sale attempt',
            NOW()
        );
        RESIGNAL;
	END;
    START TRANSACTION;
    SET v_date = CURDATE();
    IF NOT EXISTS (
		SELECT 1 FROM TRANSFER_LOG
        WHERE BATCH_ID = p_batch_id
    ) THEN 
		SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Batch has no verified transfer history';
	END IF;
    IF NOT EXISTS (
		SELECT 1 FROM INVENTORY
		WHERE BATCH_ID = p_batch_id
		AND INV_STATUS = 'Available'
	) THEN
		SIGNAL SQLSTATE '45000'
		SET MESSAGE_TEXT = 'Batch not available for sale';
	END IF;
    
    INSERT INTO SALES 
    VALUES(
		p_sale_id,
        p_batch_id,
        p_cust_id,
        p_s_id,
        v_date
    );
    
    UPDATE INVENTORY 
    SET INV_STATUS = 'Sold'
    WHERE BATCH_ID = p_batch_id;
    COMMIT;
END$$
DELIMITER ;

DROP PROCEDURE IF EXISTS Reverse_Trace;
DELIMITER $$
CREATE PROCEDURE Reverse_Trace(
	IN p_batch_id VARCHAR(10)
)
BEGIN
	DECLARE done INT DEFAULT 0;
    DECLARE v_sender VARCHAR(100);
    DECLARE v_receiver VARCHAR(100);
    DECLARE v_Date DATETIME;
    
    DECLARE cur_transfer CURSOR FOR
		SELECT S1.S_NAME AS SENDER, S2.S_NAME AS RECEIVER, T.TRANSFER_DATE
        FROM TRANSFER_LOG T
        INNER JOIN STAKEHOLDER S1 ON T.SENDER_ID = S1.S_ID
        INNER JOIN STAKEHOLDER S2 ON T.RECEIVER_ID = S2.S_ID
        WHERE T.BATCH_ID = p_batch_id;
	DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
    DROP TEMPORARY TABLE IF EXISTS TRACE_RESULT;
    CREATE TEMPORARY TABLE IF NOT EXISTS TRACE_RESULT (
		BATCH_ID VARCHAR(10),
        FROM_STAKEHOLDER VARCHAR(100),
        TO_STAKEHOLDER VARCHAR(100),
        TRANSFER_TIME DATETIME
    );
    
    OPEN cur_transfer;
    read_loop: LOOP
		FETCH cur_transfer INTO v_sender, v_receiver, v_date;
        IF DONE THEN
			LEAVE read_loop;
		END IF;
        
        INSERT INTO TRACE_RESULT
        VALUES (p_batch_id, v_sender, v_receiver, v_date);
	END LOOP;
    CLOSE CUR_TRANSFER;
    SELECT * FROM TRACE_RESULT;
    SELECT 
		S.BATCH_ID,
        C.CUST_NAME,
        S.SALE_dATE
	FROM SALES S
    JOIN CUSTOMER C ON S.CUST_ID = C.CUST_ID
    WHERE S.BATCH_ID = p_batch_id;
END$$
DELIMITER ;

DROP PROCEDURE IF EXISTS Expiry_Check;
DELIMITER $$
CREATE PROCEDURE Expiry_Check(
	IN p_s_id INT 
)
BEGIN 
	DECLARE done INT DEFAULT 0;
    DECLARE v_batch VARCHAR(10);
    DECLARE v_expiry DATE;
    DECLARE cur_exp CURSOR FOR
		SELECT B.BATCH_ID, B.EXPIRY_dATE
        FROM INVENTORY I 
        JOIN BATCH B ON I.BATCH_ID = B.BATCH_ID
        WHERE I.S_ID = p_s_id;
	DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
    OPEN Cur_exp;
    read_loop: LOOP
		FETCH cur_exp INTO v_batch, v_expiry;
        IF done THEN
			LEAVE read_loop;
		END IF;
        IF v_Expiry <= CURDATE() + INTERVAL 30 DAY THEN
			SELECT 
				v_batch AS BATCH_ID,
                v_expiry AS EXPIRY_DATE,
                'Expiring Soon' AS STATUS;
		END IF;
	END LOOP;
    CLOSE Cur_exp;
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS before_inventory_insert;
DELIMITER $$
CREATE TRIGGER before_inventory_insert
BEFORE INSERT ON INVENTORY
FOR EACH ROW
BEGIN
    
    IF EXISTS (
		SELECT 1 FROM INVENTORY
        WHERE BATCH_ID = NEW.BATCH_ID
	) THEN
		INSERT INTO REGULATORY_ALERT(BATCH_ID, REASON, ALERT_TIME)
        VALUES (
            NEW.BATCH_ID,
            'Duplicate batch attempt detected',
            NOW()
		);
	END IF;
END$$
DELIMITER ;

DROP TRIGGER IF EXISTS hash_validation_trigger;
DELIMITER $$
CREATE TRIGGER hash_validation_trigger
BEFORE INSERT ON TRANSFER_LOG
FOR EACH ROW
BEGIN
	DECLARE v_hash VARCHAR(255);
	DECLARE is_valid BOOLEAN;
	SET NEW.TRANSFER_DATE = NOW();
    SET v_hash = Generate_Hash(
        NEW.BATCH_ID,
        NEW.SENDER_ID,
        NEW.RECEIVER_ID,
        NEW.TRANSFER_DATE,
        NEW.PARENT_HASH
    );
    SET NEW.CURRENT_HASH = v_hash;
    SET is_valid = Validate_Hash(
		NEW.BATCH_ID,
        NEW.SENDER_ID,
        NEW.RECEIVER_ID,
        NEW.TRANSFER_DATE,
        NEW.PARENT_HASH,
        v_hash
	);
END$$
DELIMITER ;