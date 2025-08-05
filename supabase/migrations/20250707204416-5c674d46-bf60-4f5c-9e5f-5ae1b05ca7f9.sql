-- Add credits field to workspaces table to track AI messaging credits
ALTER TABLE public.workspaces 
ADD COLUMN credits INTEGER DEFAULT 0;

-- Add subscription_plan field to track current plan
ALTER TABLE public.workspaces 
ADD COLUMN subscription_plan TEXT DEFAULT 'none';

-- Add subscription_end field to track subscription validity
ALTER TABLE public.workspaces 
ADD COLUMN subscription_end TIMESTAMP WITH TIME ZONE;