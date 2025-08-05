-- Add 'whatsapp' to the allowed interaction types
ALTER TABLE contact_interactions 
DROP CONSTRAINT contact_interactions_interaction_type_check;

ALTER TABLE contact_interactions 
ADD CONSTRAINT contact_interactions_interaction_type_check 
CHECK (interaction_type = ANY (ARRAY['chat'::text, 'email'::text, 'phone'::text, 'whatsapp'::text, 'import'::text, 'update'::text]));

-- Add 'escalated' to the allowed status values  
ALTER TABLE contact_interactions 
DROP CONSTRAINT contact_interactions_status_check;

ALTER TABLE contact_interactions 
ADD CONSTRAINT contact_interactions_status_check 
CHECK (status = ANY (ARRAY['active'::text, 'resolved'::text, 'closed'::text, 'in-progress'::text, 'escalated'::text]));