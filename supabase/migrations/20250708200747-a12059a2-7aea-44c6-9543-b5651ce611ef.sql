-- Add user identification enforcement setting to widget configurations
ALTER TABLE public.widget_configurations 
ADD COLUMN require_user_identification boolean NOT NULL DEFAULT false;