import React from 'react';
import { useIsMobile } from "@/hooks/use-mobile";

interface ResponsiveWrapperProps {
  children: React.ReactNode;
}

export const ResponsiveWrapper = ({ children }: ResponsiveWrapperProps) => {
  const isMobile = useIsMobile();
  
  return (
    <div className={`max-w-full overflow-hidden ${isMobile ? 'mobile-layout' : ''}`}>
      {children}
    </div>
  );
};