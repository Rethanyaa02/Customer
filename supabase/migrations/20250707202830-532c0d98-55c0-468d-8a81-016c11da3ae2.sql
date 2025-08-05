-- Add ai_agent_config column to workspaces table
ALTER TABLE public.workspaces 
ADD COLUMN ai_agent_config JSONB;