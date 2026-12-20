-- Teacher access is controlled by TEACHER_EMAIL. Accounts are created after OTP verification.
-- Retire the legacy demo teacher without deleting any of its files or account data.
UPDATE user SET role='family' WHERE email='teacher@alrawda.example' AND role='teacher';
