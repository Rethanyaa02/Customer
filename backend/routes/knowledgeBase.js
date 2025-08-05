import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import KnowledgeBaseDocument from '../models/KnowledgeBaseDocument.js';
import axios from 'axios';
import FormData from 'form-data';

const router = express.Router();

// Helper function to make OpenAI API calls (following Supabase edge function pattern)
const makeOpenAIApiCall = async (endpoint, method = 'POST', body = null) => {
  const openaiApiKey = process.env.OPENAI_API_KEY;
  if (!openaiApiKey) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }

  const url = `https://api.openai.com/v1/${endpoint}`;
  const headers = {
    'Authorization': `Bearer ${openaiApiKey}`,
    'Content-Type': 'application/json',
    'OpenAI-Beta': 'assistants=v2',
  };

  const options = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  console.log(`Making OpenAI API call to: ${url}`);
  const response = await fetch(url, options);

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`OpenAI API call failed: ${errorText}`);
    throw new Error(`OpenAI API call failed: ${errorText}`);
  }

  return await response.json();
};

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Get all knowledge base documents for a workspace
router.get('/:workspaceId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;

    console.log('Requested workspace ID:', workspaceId);
    console.log('User ID:', req.user.userId);

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    console.log('Membership found:', !!membership);

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get documents from database
    console.log('Searching for documents with workspace_id:', workspaceId);

    const documents = await KnowledgeBaseDocument.find({ workspace_id: workspaceId })
      .sort({ createdAt: -1 });

    console.log('Found documents:', documents.length);

    // Debug: Check all documents in the database
    const allDocuments = await KnowledgeBaseDocument.find({});
    console.log('All documents in database:', allDocuments.map(doc => ({
      id: doc._id,
      workspace_id: doc.workspace_id,
      name: doc.name
    })));

    res.json({ documents });
  } catch (error) {
    console.error('Get knowledge base error:', error);
    res.status(500).json({ error: 'Failed to get knowledge base' });
  }
});

// Upload a knowledge base document
router.post('/:workspaceId/upload', [
  authenticateToken,
  upload.single('file')
], async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'File is required' });
    }

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Get workspace to check if assistant is initialized
    const workspace = await WorkspaceMember.findOne({ workspace_id: workspaceId }).populate('workspace');
    if (!workspace?.workspace?.vector_store_id) {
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
    await makeOpenAIApiCall(`vector_stores/${workspace.workspace.vector_store_id}/files`, 'POST', {
      file_id: uploadedFile.id,
    });

    // Save document record to database
    console.log('Saving document with workspace_id:', workspaceId);

    const document = new KnowledgeBaseDocument({
      workspace_id: workspaceId,
      name: file.originalname,
      file_type: file.mimetype,
      file_size: file.size,
      openai_file_id: uploadedFile.id,
      status: 'processed',
    });

    await document.save();
    console.log('Document saved with ID:', document._id, 'workspace_id:', document.workspace_id);

    res.status(201).json({
      document: {
        id: document._id,
        name: document.name,
        file_type: document.file_type,
        file_size: document.file_size,
        status: document.status,
        workspace_id: document.workspace_id,
        created_at: document.createdAt,
        updated_at: document.updatedAt
      }
    });
  } catch (error) {
    console.error('Upload knowledge base error:', error);
    res.status(500).json({ error: 'Failed to upload document' });
  }
});

// Scrape website and add to knowledge base
router.post('/:workspaceId/scrape', [
  authenticateToken,
  body('url').isURL().withMessage('Valid URL is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { url } = req.body;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Get workspace to check if assistant is initialized
    const workspace = await WorkspaceMember.findOne({ workspace_id: workspaceId }).populate('workspace');
    if (!workspace?.workspace?.vector_store_id) {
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
    await makeOpenAIApiCall(`vector_stores/${workspace.workspace.vector_store_id}/files`, 'POST', {
      file_id: uploadedFile.id,
    });

    // Save document record to database
    console.log('Saving scraped document with workspace_id:', workspaceId);

    const document = new KnowledgeBaseDocument({
      workspace_id: workspaceId,
      name: fileName,
      file_type: 'text/markdown',
      file_size: markdownContent.length,
      openai_file_id: uploadedFile.id,
      status: 'processed',
      url: url,
      title: pageTitle,
    });

    await document.save();
    console.log('Scraped document saved with ID:', document._id, 'workspace_id:', document.workspace_id);

    res.status(201).json({
      document: {
        id: document._id,
        name: document.name,
        file_type: document.file_type,
        file_size: document.file_size,
        status: document.status,
        workspace_id: document.workspace_id,
        url: document.url,
        title: document.title,
        created_at: document.createdAt,
        updated_at: document.updatedAt
      }
    });
  } catch (error) {
    console.error('Scrape website error:', error);
    res.status(500).json({ error: 'Failed to scrape website' });
  }
});

// Delete a knowledge base document
router.delete('/:workspaceId/:documentId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId, documentId } = req.params;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Get the document
    const document = await KnowledgeBaseDocument.findOne({
      _id: documentId,
      workspace_id: workspaceId
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Get workspace to access vector store
    const workspace = await WorkspaceMember.findOne({ workspace_id: workspaceId }).populate('workspace');

    // Delete from OpenAI
    await makeOpenAIApiCall(`files/${document.openai_file_id}`, 'DELETE');

    // Remove from vector store if workspace has one
    if (workspace?.workspace?.vector_store_id) {
      try {
        await getOpenAI().beta.vectorStores.files.del(workspace.workspace.vector_store_id, document.openai_file_id);
      } catch (error) {
        console.error('Error removing file from vector store:', error);
      }
    }

    // Delete from database
    await KnowledgeBaseDocument.findByIdAndDelete(documentId);

    res.json({ success: true });
  } catch (error) {
    console.error('Delete knowledge base error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

export default router; 