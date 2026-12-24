-- ShopSphere passwordless OTP migration (MySQL 8.0)
-- Back up shopsphere_db before running. This preserves existing customer/order data.
USE shopsphere_db;
ALTER TABLE users MODIFY email VARCHAR(180) NULL, MODIFY password_hash VARCHAR(255) NULL;
ALTER TABLE otp_verifications MODIFY purpose ENUM('verify_email', 'verify_phone', 'reset_password', 'auth') NOT NULL;
-- Existing users/admins keep their IDs, roles, orders, carts and addresses.
