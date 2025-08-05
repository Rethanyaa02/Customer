-- Fix existing anonymous threads that were incorrectly marked as non-anonymous
UPDATE user_threads 
SET is_anonymous = true 
WHERE session_id LIKE 'widget-%' AND is_anonymous = false;