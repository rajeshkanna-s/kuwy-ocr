-- ============================================================================
-- Migration V6: Restrict User Emails Strictly to @kuwy.in Domain
-- ============================================================================

-- Migrate existing @kuwy.com accounts to @kuwy.in
UPDATE users
SET email = CONCAT(SUBSTRING_INDEX(email, '@', 1), '@kuwy.in')
WHERE LOWER(email) LIKE '%@kuwy.com'
  AND NOT EXISTS (
      SELECT 1 FROM (SELECT email AS e FROM users) AS u2
      WHERE LOWER(u2.e) = LOWER(CONCAT(SUBSTRING_INDEX(users.email, '@', 1), '@kuwy.in'))
  );

-- Migrate ownership records from @kuwy.com to @kuwy.in
UPDATE documents
SET owner_email = CONCAT(SUBSTRING_INDEX(owner_email, '@', 1), '@kuwy.in')
WHERE owner_email IS NOT NULL AND LOWER(owner_email) LIKE '%@kuwy.com';

UPDATE pdf_jobs
SET owner_email = CONCAT(SUBSTRING_INDEX(owner_email, '@', 1), '@kuwy.in')
WHERE owner_email IS NOT NULL AND LOWER(owner_email) LIKE '%@kuwy.com';

-- Deactivate any non-@kuwy.in accounts and revoke their tokens
UPDATE user_tokens ut
JOIN users u ON ut.user_id = u.id
SET ut.revoked = TRUE
WHERE LOWER(u.email) NOT LIKE '%@kuwy.in';

UPDATE users
SET is_active = FALSE
WHERE LOWER(email) NOT LIKE '%@kuwy.in';
