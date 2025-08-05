-- Fix workspace name for existing user who has company metadata but wrong workspace name
UPDATE public.workspaces 
SET name = 'Acme''s Workspace'
WHERE owner_id = '12c93ac0-be52-4ea8-ae02-b769c701dd4b'
AND name = 'contact''s Workspace';