import express from 'express';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';
import https from 'https';
import { authenticateToken } from './auth.js';
import Workspace from '../models/Workspace.js';
import KnowledgeBaseDocument from '../models/KnowledgeBaseDocument.js';
import ContactInteraction from '../models/ContactInteraction.js';
import UserThread from '../models/UserThread.js';
import Contact from '../models/Contact.js';

const router = express.Router();

// Helper function to make OpenAI API calls using axios (better SSL handling)
const makeOpenAIApiCall = async (endpoint, method = 'POST', body = null, retries = 3) => {
  const openaiApiKey = process.env.OPENAI_API_KEY;
  if (!openaiApiKey) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }

  const url = `https://api.openai.com/v1/${endpoint}`;
  const headers = {
    'Authorization': `Bearer ${openaiApiKey}`,
    'Content-Type': 'application/json',
    'OpenAI-Beta': 'assistants=v2',
    'User-Agent': 'Adya-Backend/1.0',
  };

  console.log(`Making OpenAI API call to: ${url}`);
  console.log('Request body:', body);

  // Create axios instance with SSL configuration
  const axiosInstance = axios.create({
    timeout: 30000, // 30 second timeout
    httpsAgent: new https.Agent({
      rejectUnauthorized: true,
      secureProtocol: 'TLSv1_2_method',
    }),
  });

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const config = {
        method: method.toLowerCase(),
        url: url,
        headers: headers,
      };

      // Only add data for non-GET requests
      if (method.toLowerCase() !== 'get' && body) {
        config.data = body;
      }

      const response = await axiosInstance(config);

      return response.data;
    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error.message);
      
      if (error.response) {
        // Server responded with error status
        console.error(`OpenAI API call failed: ${error.response.status} ${error.response.statusText}`);
        console.error(`Error response:`, error.response.data);
        throw new Error(`OpenAI API call failed: ${error.response.status} ${error.response.statusText} - ${JSON.stringify(error.response.data)}`);
      } else if (error.request) {
        // Request was made but no response received (network error)
        console.error('Network error - no response received');
        if (attempt === retries) {
          throw new Error(`Network error after ${retries} attempts: ${error.message}`);
        }
      } else {
        // Something else happened
        console.error('Request setup error:', error.message);
        if (attempt === retries) {
          throw new Error(`Request failed after ${retries} attempts: ${error.message}`);
        }
      }
      
      // Wait before retrying (exponential backoff)
      const delay = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s
      console.log(`Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

// Test OpenAI connection
router.get('/test-openai', async (req, res) => {
  try {
    console.log('Testing OpenAI API connectivity...');
    
    // Test with a simple API call
    const result = await makeOpenAIApiCall('models', 'GET');
    
    res.json({ 
      success: true, 
      message: 'OpenAI API connection successful',
      models: result.data 
    });
  } catch (error) {
    console.error('OpenAI test error:', error);
    res.status(500).json({ 
      error: error.message,
      type: 'OpenAI API connectivity test failed'
    });
  }
});

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Initialize assistant for a workspace (following Supabase edge function pattern)
router.post('/initialize-assistant', authenticateToken, async (req, res) => {
  try {
    console.log('Initializing assistant for workspace:', req.body);
    const { workspace_id, workspace_name } = req.body;

    if (!workspace_id || !workspace_name) {
      return res.status(400).json({ error: 'Workspace ID and name are required' });
    }

    // Check if user has access to this workspace
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace || workspace.owner_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    console.log('Workspace found:', workspace.name);

    // Create vector store (following Supabase pattern)
    console.log('Creating vector store...');
    const vectorStore = await makeOpenAIApiCall('vector_stores', 'POST', {
      name: `${workspace_name} Knowledge Base`,
    });
    console.log('Vector store created:', vectorStore.id);

    // Create assistant (following Supabase pattern)
    console.log('Creating assistant...');
    console.log('Assistant payload:', {
      name: `${workspace_name} Support Assistant`,
      instructions: `You are a helpful customer support assistant for ${workspace_name}. Use the knowledge base to answer questions accurately and professionally. If you don't find relevant information in the knowledge base, politely explain that you don't have that specific information available.`,
      model: 'gpt-4o-mini',
      tools: [{ type: 'file_search' }],
      tool_resources: {
        file_search: {
          vector_store_ids: [vectorStore.id]
        }
      }
    });
    
    const assistant = await makeOpenAIApiCall('assistants', 'POST', {
      name: `${workspace_name} Support Assistant`,
      instructions: `You are a helpful customer support assistant for ${workspace_name}. Use the knowledge base to answer questions accurately and professionally. If you don't find relevant information in the knowledge base, politely explain that you don't have that specific information available.`,
      model: 'gpt-4o-mini',
      tools: [{ type: 'file_search' }],
      tool_resources: {
        file_search: {
          vector_store_ids: [vectorStore.id]
        }
      }
    });
    console.log('Assistant created:', assistant.id);

    // Update workspace with assistant and vector store IDs
    await Workspace.findByIdAndUpdate(workspace_id, {
      assistant_id: assistant.id,
      vector_store_id: vectorStore.id,
    });
    console.log('Workspace updated with assistant and vector store IDs');

    res.json({
      success: true,
      assistant_id: assistant.id,
      vector_store_id: vectorStore.id
    });

  } catch (error) {
    console.error('Error initializing assistant:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message });
  }
});

// Upload knowledge base file
router.post('/upload-knowledge-file', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { workspace_id } = req.body;
    const file = req.file;

    if (!file || !workspace_id) {
      return res.status(400).json({ error: 'File and workspace_id are required' });
    }

    // Check if user has access to this workspace
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace || workspace.owner_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!workspace.vector_store_id) {
      return res.status(400).json({ error: 'Assistant not initialized for this workspace' });
    }

    // Upload file to OpenAI
    const uploadFormData = new FormData();
    uploadFormData.append('file', file.buffer, {
      filename: file.originalname,
      contentType: file.mimetype,
    });
    uploadFormData.append('purpose', 'assistants');

    const uploadResponse = await axios.post('https://api.openai.com/v1/files', uploadFormData, {
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        ...uploadFormData.getHeaders(),
      },
    });

    const uploadedFile = uploadResponse.data;

    // Add file to vector store (following Supabase pattern)
    await makeOpenAIApiCall(`vector_stores/${workspace.vector_store_id}/files`, 'POST', {
      file_id: uploadedFile.id,
    });

    // Save document record to database
    const document = new KnowledgeBaseDocument({
      workspace_id,
      name: file.originalname,
      file_type: file.mimetype,
      file_size: file.size,
      openai_file_id: uploadedFile.id,
      status: 'processed',
    });

    await document.save();

    res.json({
      success: true,
      file_id: uploadedFile.id,
      name: file.originalname
    });

  } catch (error) {
    console.error('Error uploading knowledge file:', error);
    res.status(500).json({ error: error.message });
  }
});

// Scrape website and add to knowledge base
router.post('/scrape-website', authenticateToken, async (req, res) => {
  try {
    const { url, workspace_id } = req.body;

    if (!url || !workspace_id) {
      return res.status(400).json({ error: 'URL and workspace_id are required' });
    }

    // Check if user has access to this workspace
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace || workspace.owner_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!workspace.vector_store_id) {
      return res.status(400).json({ error: 'Assistant not initialized for this workspace' });
    }

    // Scrape the website using Firecrawl
    const scrapeResponse = await axios.post('https://api.firecrawl.dev/v1/scrape', {
      url: url,
      formats: ['markdown'],
      onlyMainContent: true,
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.FIRECRAWL_API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    const scrapeData = scrapeResponse.data;

    if (!scrapeData.success || !scrapeData.data?.markdown) {
      throw new Error('Failed to scrape website content');
    }

    const markdownContent = scrapeData.data.markdown;
    const pageTitle = scrapeData.data.metadata?.title || new URL(url).hostname;
    const fileName = `${pageTitle.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_')}.md`;

    // Create a file blob from the markdown content
    const fileBuffer = Buffer.from(markdownContent, 'utf-8');
    const uploadFormData = new FormData();
    uploadFormData.append('file', fileBuffer, {
      filename: fileName,
      contentType: 'text/markdown',
    });
    uploadFormData.append('purpose', 'assistants');

    // Upload file to OpenAI
    const uploadResponse = await axios.post('https://api.openai.com/v1/files', uploadFormData, {
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        ...uploadFormData.getHeaders(),
      },
    });

    const uploadedFile = uploadResponse.data;

    // Add file to vector store (following Supabase pattern)
    await makeOpenAIApiCall(`vector_stores/${workspace.vector_store_id}/files`, 'POST', {
      file_id: uploadedFile.id,
    });

    // Save document record to database
    const document = new KnowledgeBaseDocument({
      workspace_id,
      name: fileName,
      file_type: 'text/markdown',
      file_size: markdownContent.length,
      openai_file_id: uploadedFile.id,
      status: 'processed',
      url: url,
      title: pageTitle,
    });

    await document.save();

    res.json({
      success: true,
      file_id: uploadedFile.id,
      name: fileName,
      url: url,
      title: pageTitle
    });

  } catch (error) {
    console.error('Error scraping website:', error);
    res.status(500).json({ error: error.message });
  }
});

// Chat with assistant
router.post('/chat-with-assistant', authenticateToken, async (req, res) => {
  try {
    const { message, workspace_id, thread_id, contact_id, email, session_id } = req.body;

    if (!message || !workspace_id) {
      return res.status(400).json({ error: 'Message and workspace_id are required' });
    }

    // Get workspace assistant
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace?.assistant_id) {
      return res.status(400).json({ error: 'Workspace not found or assistant not initialized' });
    }

    // Check if a human agent has already responded in this thread
    if (thread_id) {
      const agentMessage = await ContactInteraction.findOne({
        workspace_id,
        thread_id,
        status: 'in_progress',
        'metadata.sender': 'agent'
      });

      if (agentMessage) {
        // Just save the user message without triggering AI
        const userInteraction = new ContactInteraction({
          workspace_id,
          contact_id: contact_id,
          interaction_type: 'chat',
          content: message,
          thread_id: thread_id,
          status: 'pending'
        });

        await userInteraction.save();

        return res.json({
          success: true,
          message: 'Message received and will be handled by human agent',
          thread_id: thread_id,
          agent_takeover: true
        });
      }
    }

    // Check credits before proceeding
    if (workspace.credits <= 0) {
      return res.status(402).json({
        error: 'Insufficient AI messaging credits. Please upgrade your subscription to continue.',
        credits_remaining: workspace.credits
      });
    }

    // Deduct credits
    await Workspace.findByIdAndUpdate(workspace_id, {
      $inc: { credits: -1 }
    });

    let currentThreadId = thread_id;

    // Create thread if needed
    if (!currentThreadId) {
      const thread = await makeOpenAIApiCall('threads', 'POST');
      currentThreadId = thread.id;
    }

    // Add message to thread
    await makeOpenAIApiCall(`threads/${currentThreadId}/messages`, 'POST', {
      role: 'user',
      content: message,
    });

    // Run the assistant
    const run = await makeOpenAIApiCall(`threads/${currentThreadId}/runs`, 'POST', {
      assistant_id: workspace.assistant_id,
      tools: [
        {
          type: "file_search"
        },
        {
          type: "function",
          function: {
            name: "escalate_to_human",
            description: "Escalate the conversation to a human agent when the customer requests human support or when the assistant cannot adequately help",
            parameters: {
              type: "object",
              properties: {
                reason: {
                  type: "string",
                  description: "The reason for escalation"
                },
                message: {
                  type: "string",
                  description: "Message to send to the customer about the escalation"
                }
              },
              required: ["reason", "message"]
            }
          }
        }
      ],
      tool_choice: {
        type: "file_search"
      }
    });

    // Poll for completion
    let runStatus = run.status;
    let attempts = 0;
    const maxAttempts = 30;

    while (runStatus === 'queued' || runStatus === 'in_progress') {
      if (attempts >= maxAttempts) {
        throw new Error('Assistant run timed out');
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

      // Use direct fetch for run status polling (following Supabase pattern exactly)
      const statusResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'OpenAI-Beta': 'assistants=v2',
        },
      });

      if (!statusResponse.ok) {
        throw new Error(`Failed to get run status: ${await statusResponse.text()}`);
      }

      const statusData = await statusResponse.json();
      runStatus = statusData.status;
      attempts++;
    }

    if (runStatus === 'requires_action') {
      // Handle function calls
      const runResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'OpenAI-Beta': 'assistants=v2',
        },
      });

      if (!runResponse.ok) {
        throw new Error(`Failed to get run data: ${await runResponse.text()}`);
      }

      const runData = await runResponse.json();
      const toolCalls = runData.required_action?.submit_tool_outputs?.tool_calls || [];

      const toolOutputs = [];

      for (const toolCall of toolCalls) {
        if (toolCall.function.name === 'escalate_to_human') {
          const args = JSON.parse(toolCall.function.arguments);

          // Handle escalation
          const escalationMessage = new ContactInteraction({
            workspace_id,
            contact_id: contact_id,
            interaction_type: 'chat',
            content: args.message,
            thread_id: currentThreadId,
            status: 'in_progress',
            metadata: { sender: 'system', reason: args.reason }
          });

          await escalationMessage.save();

          toolOutputs.push({
            tool_call_id: toolCall.id,
            output: JSON.stringify({
              success: true,
              message: 'Escalated to human agent'
            })
          });
        }
      }

      // Submit tool outputs
      if (toolOutputs.length > 0) {
        await makeOpenAIApiCall(`threads/${currentThreadId}/runs/${run.id}/submit_tool_outputs`, 'POST', {
          tool_outputs: toolOutputs,
        });

        // Continue polling for completion
        runStatus = 'in_progress';
        while (runStatus === 'queued' || runStatus === 'in_progress') {
          await new Promise(resolve => setTimeout(resolve, 1000));

          const statusResponse = await fetch(`https://api.openai.com/v1/threads/${currentThreadId}/runs/${run.id}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
              'OpenAI-Beta': 'assistants=v2',
            },
          });

          if (!statusResponse.ok) {
            throw new Error(`Failed to get run status: ${await statusResponse.text()}`);
          }

          const statusData = await statusResponse.json();
          runStatus = statusData.status;
        }
      }
    }

    if (runStatus !== 'completed') {
      throw new Error(`Assistant run failed with status: ${runStatus}`);
    }

    // Get the assistant's response
    const messages = await makeOpenAIApiCall(`threads/${currentThreadId}/messages`, 'GET');
    const latestMessage = messages.data[0];

    // Handle contact creation/lookup
    let contactToUse = null;

    if (contact_id) {
      contactToUse = contact_id;
    } else if (email) {
      // Try to find or create contact by email
      let existingContact = await Contact.findOne({
        workspace_id,
        email
      });

      if (existingContact) {
        contactToUse = existingContact._id;
      } else {
        // Create new contact
        const newContact = new Contact({
          workspace_id,
          name: email.split('@')[0],
          email,
          status: 'pending'
        });

        const savedContact = await newContact.save();
        contactToUse = savedContact._id;
      }
    } else if (session_id) {
      // For anonymous users, try to find the contact by thread_id
      const threadData = await UserThread.findOne({
        workspace_id,
        thread_id: currentThreadId
      });

      if (threadData?.contact_id) {
        contactToUse = threadData.contact_id;
      }
    }

    // Save user message
    const userInteraction = new ContactInteraction({
      workspace_id,
      contact_id: contactToUse,
      interaction_type: 'chat',
      content: message,
      thread_id: currentThreadId,
      status: 'pending'
    });

    await userInteraction.save();

    // Save assistant response
    const assistantInteraction = new ContactInteraction({
      workspace_id,
      contact_id: contactToUse,
      interaction_type: 'chat',
      content: latestMessage.content[0].text.value,
      thread_id: currentThreadId,
      status: 'completed',
      metadata: { sender: 'assistant' }
    });

    await assistantInteraction.save();

    // Update or create user_threads mapping
    if (contactToUse) {
      await UserThread.findOneAndUpdate(
        {
          workspace_id,
          contact_id: contactToUse
        },
        {
          workspace_id,
          contact_id: contactToUse,
          thread_id: currentThreadId,
          is_anonymous: false
        },
        { upsert: true }
      );
    } else if (session_id) {
      // For anonymous users
      await UserThread.findOneAndUpdate(
        {
          workspace_id,
          session_id
        },
        {
          workspace_id,
          thread_id: currentThreadId,
          session_id,
          is_anonymous: true
        },
        { upsert: true }
      );
    }

    res.json({
      success: true,
      response: latestMessage.content[0].text.value,
      thread_id: currentThreadId
    });

  } catch (error) {
    console.error('Error in chat with assistant:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete knowledge file
router.delete('/delete-knowledge-file/:fileId', authenticateToken, async (req, res) => {
  try {
    const { fileId } = req.params;
    const { workspace_id } = req.body;

    if (!workspace_id) {
      return res.status(400).json({ error: 'Workspace ID is required' });
    }

    // Check if user has access to this workspace
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace || workspace.owner_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get the document
    const document = await KnowledgeBaseDocument.findOne({
      openai_file_id: fileId,
      workspace_id
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Delete from OpenAI
    await getOpenAI().files.del(fileId);

    // Remove from vector store if workspace has one
    if (workspace.vector_store_id) {
      try {
        await getOpenAI().beta.vectorStores.files.del(workspace.vector_store_id, fileId);
      } catch (error) {
        console.error('Error removing file from vector store:', error);
      }
    }

    // Delete from database
    await KnowledgeBaseDocument.findByIdAndDelete(document._id);

    res.json({ success: true });

  } catch (error) {
    console.error('Error deleting knowledge file:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get user thread
router.post('/get-user-thread', async (req, res) => {
  try {
    const { workspace_id, contact_id, session_id } = req.body;

    if (!workspace_id) {
      return res.status(400).json({ error: 'Workspace ID is required' });
    }

    let threadData = null;

    if (contact_id) {
      threadData = await UserThread.findOne({
        workspace_id,
        contact_id
      });
    } else if (session_id) {
      threadData = await UserThread.findOne({
        workspace_id,
        session_id
      });
    }

    if (threadData) {
      res.json({
        success: true,
        thread_id: threadData.thread_id,
        contact_id: threadData.contact_id
      });
    } else {
      res.json({
        success: true,
        thread_id: null,
        contact_id: null
      });
    }

  } catch (error) {
    console.error('Error getting user thread:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update AI agent
router.put('/update-ai-agent', authenticateToken, async (req, res) => {
  try {
    const { workspace_id, assistant_id, instructions } = req.body;

    if (!workspace_id || !assistant_id) {
      return res.status(400).json({ error: 'Workspace ID and assistant ID are required' });
    }

    // Check if user has access to this workspace
    const workspace = await Workspace.findById(workspace_id);
    if (!workspace || workspace.owner_id !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update assistant
    await getOpenAI().beta.assistants.update(assistant_id, {
      instructions: instructions
    });

    res.json({ success: true });

  } catch (error) {
    console.error('Error updating AI agent:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router; 