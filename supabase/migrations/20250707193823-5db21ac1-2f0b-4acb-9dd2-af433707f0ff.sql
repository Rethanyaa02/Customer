-- Enable realtime for contact_interactions table
ALTER TABLE contact_interactions REPLICA IDENTITY FULL;

-- Add the contact_interactions table to the realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE contact_interactions;