-- Temporarily update workspace to trigger initialization
UPDATE public.workspaces 
SET 
  assistant_id = 'temp-placeholder',
  vector_store_id = 'temp-placeholder'
WHERE id = 'cc257327-0f50-4ccb-be89-ca9b618b64f2';