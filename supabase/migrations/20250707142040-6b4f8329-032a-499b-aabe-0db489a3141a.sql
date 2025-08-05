-- Drop the existing SELECT policy that requires authentication
DROP POLICY "Users can view widget config for their workspace" ON public.widget_configurations;

-- Create a new policy that allows public read access to widget configurations
CREATE POLICY "Public can view widget configurations" 
ON public.widget_configurations 
FOR SELECT 
USING (true);