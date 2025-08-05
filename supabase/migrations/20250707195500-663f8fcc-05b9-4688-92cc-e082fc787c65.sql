-- Delete duplicate Human Escalation workflows and their steps
DELETE FROM workflow_steps WHERE workflow_id IN (
  SELECT id FROM workflows WHERE name = 'Human Escalation'
);

DELETE FROM workflow_executions WHERE workflow_id IN (
  SELECT id FROM workflows WHERE name = 'Human Escalation'  
);

DELETE FROM workflows WHERE name = 'Human Escalation';