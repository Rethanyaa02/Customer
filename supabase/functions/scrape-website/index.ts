import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url, workspace_id } = await req.json();

    if (!url || !workspace_id) {
      throw new Error('URL and workspace_id are required');
    }

    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY');
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    
    if (!firecrawlApiKey) {
      throw new Error('Firecrawl API key not configured');
    }
    
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Scraping URL:', url);

    // Get workspace details
    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .select('vector_store_id')
      .eq('id', workspace_id)
      .single();

    if (workspaceError || !workspace?.vector_store_id) {
      throw new Error('Workspace not found or assistant not initialized');
    }

    // Scrape the website using Firecrawl
    const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: url,
        formats: ['markdown'],
        onlyMainContent: true,
      }),
    });

    if (!scrapeResponse.ok) {
      const errorText = await scrapeResponse.text();
      throw new Error(`Firecrawl API error: ${errorText}`);
    }

    const scrapeData = await scrapeResponse.json();
    
    if (!scrapeData.success || !scrapeData.data?.markdown) {
      throw new Error('Failed to scrape website content');
    }

    const markdownContent = scrapeData.data.markdown;
    const pageTitle = scrapeData.data.metadata?.title || new URL(url).hostname;
    const fileName = `${pageTitle.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_')}.md`;

    console.log('Scraped content length:', markdownContent.length);
    console.log('Page title:', pageTitle);

    // Create a file blob from the markdown content
    const fileBlob = new Blob([markdownContent], { type: 'text/markdown' });
    const formData = new FormData();
    formData.append('file', fileBlob, fileName);
    formData.append('purpose', 'assistants');

    // Upload file to OpenAI
    const uploadResponse = await fetch('https://api.openai.com/v1/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
      },
      body: formData,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Failed to upload file: ${await uploadResponse.text()}`);
    }

    const uploadedFile = await uploadResponse.json();
    console.log('Uploaded file to OpenAI:', uploadedFile.id);

    // Add file to vector store
    const vectorStoreResponse = await fetch(`https://api.openai.com/v1/vector_stores/${workspace.vector_store_id}/files`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2',
      },
      body: JSON.stringify({
        file_id: uploadedFile.id,
      }),
    });

    if (!vectorStoreResponse.ok) {
      throw new Error(`Failed to add file to vector store: ${await vectorStoreResponse.text()}`);
    }

    console.log('Added file to vector store');

    // Save document record to database
    const { error: dbError } = await supabase
      .from('knowledge_base_documents')
      .insert({
        workspace_id,
        name: fileName,
        file_type: 'text/markdown',
        file_size: markdownContent.length,
        openai_file_id: uploadedFile.id,
        status: 'processed',
      });

    if (dbError) {
      console.error('Failed to save document record:', dbError);
      throw new Error('Failed to save document record');
    }

    console.log(`Successfully scraped and uploaded ${fileName} for workspace ${workspace_id}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        file_id: uploadedFile.id,
        name: fileName,
        url: url,
        title: pageTitle
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in scrape-website function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});