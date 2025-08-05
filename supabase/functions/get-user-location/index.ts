import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const maxmindAccountId = Deno.env.get('MAXMIND_ACCOUNT_ID');
    const maxmindLicenseKey = Deno.env.get('MAXMIND_LICENSE_KEY');

    if (!maxmindAccountId || !maxmindLicenseKey) {
      throw new Error('MaxMind credentials not configured');
    }

    // Get client IP from request headers
    const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                    req.headers.get('x-real-ip') || 
                    'me'; // 'me' will use the requester's IP

    // Call MaxMind GeoIP Country API
    const maxmindUrl = `https://geoip.maxmind.com/geoip/v2.1/country/${clientIP}`;
    const auth = btoa(`${maxmindAccountId}:${maxmindLicenseKey}`);

    const response = await fetch(maxmindUrl, {
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`MaxMind API error: ${response.status}`);
    }

    const data = await response.json();
    
    // Extract country information
    const countryCode = data.country?.iso_code || 'US';
    const countryName = data.country?.names?.en || 'United States';
    const isIndia = countryCode === 'IN';

    console.log('MaxMind geolocation result:', { 
      ip: clientIP, 
      country: countryName, 
      countryCode, 
      isIndia 
    });

    return new Response(
      JSON.stringify({
        success: true,
        country: countryName,
        countryCode,
        isIndia,
        ip: clientIP
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in get-user-location function:', error);
    
    // Fallback to default (US) if geolocation fails
    return new Response(
      JSON.stringify({
        success: true,
        country: 'United States',
        countryCode: 'US',
        isIndia: false,
        fallback: true,
        error: error.message
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});