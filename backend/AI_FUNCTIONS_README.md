# AI Functions Implementation

This document describes all the AI functions that have been implemented in the backend to replace the Supabase functions.

## Setup

### Environment Variables

Add the following environment variables to your `config.env`:

```env
OPENAI_API_KEY=your-openai-api-key-here
FIRECRAWL_API_KEY=your-firecrawl-api-key-here
```

### Dependencies

The following new dependencies have been added to `package.json`:

```json
{
  "openai": "^4.20.1",
  "axios": "^1.6.0",
  "form-data": "^4.0.0"
}
```

Install the new dependencies:

```bash
npm install
```

## Models

### KnowledgeBaseDocument

A new model has been created to store knowledge base documents:

```javascript
{
  workspace_id: String (required),
  name: String (required),
  file_type: String (required),
  file_size: Number (required),
  openai_file_id: String (required),
  status: String (enum: ['processing', 'processed', 'failed']),
  url: String (optional),
  title: String (optional)
}
```

## API Endpoints

### AI Functions (`/api/ai`)

#### 1. Initialize Assistant
**POST** `/api/ai/initialize-assistant`

Creates an OpenAI assistant and vector store for a workspace.

**Request Body:**
```json
{
  "workspace_id": "workspace_id",
  "workspace_name": "Workspace Name"
}
```

**Response:**
```json
{
  "success": true,
  "assistant_id": "asst_...",
  "vector_store_id": "vs_..."
}
```

#### 2. Upload Knowledge File
**POST** `/api/ai/upload-knowledge-file`

Uploads a file to the knowledge base and adds it to the vector store.

**Request:** Multipart form data
- `file`: The file to upload
- `workspace_id`: Workspace ID

**Response:**
```json
{
  "success": true,
  "file_id": "file_...",
  "name": "filename.pdf"
}
```

#### 3. Scrape Website
**POST** `/api/ai/scrape-website`

Scrapes a website and adds the content to the knowledge base.

**Request Body:**
```json
{
  "url": "https://example.com",
  "workspace_id": "workspace_id"
}
```

**Response:**
```json
{
  "success": true,
  "file_id": "file_...",
  "name": "Example_Website.md",
  "url": "https://example.com",
  "title": "Example Website"
}
```

#### 4. Chat with Assistant
**POST** `/api/ai/chat-with-assistant`

Sends a message to the AI assistant and gets a response.

**Request Body:**
```json
{
  "message": "Hello, how can you help me?",
  "workspace_id": "workspace_id",
  "thread_id": "thread_...", // optional
  "contact_id": "contact_id", // optional
  "email": "user@example.com", // optional
  "session_id": "session_id" // optional
}
```

**Response:**
```json
{
  "success": true,
  "response": "Hello! I'm here to help you...",
  "thread_id": "thread_..."
}
```

#### 5. Delete Knowledge File
**DELETE** `/api/ai/delete-knowledge-file/:fileId`

Deletes a file from the knowledge base and vector store.

**Request Body:**
```json
{
  "workspace_id": "workspace_id"
}
```

**Response:**
```json
{
  "success": true
}
```

#### 6. Get User Thread
**POST** `/api/ai/get-user-thread`

Retrieves the thread ID for a user.

**Request Body:**
```json
{
  "workspace_id": "workspace_id",
  "contact_id": "contact_id", // optional
  "session_id": "session_id" // optional
}
```

**Response:**
```json
{
  "success": true,
  "thread_id": "thread_...",
  "contact_id": "contact_id"
}
```

#### 7. Update AI Agent
**PUT** `/api/ai/update-ai-agent`

Updates the assistant's instructions.

**Request Body:**
```json
{
  "workspace_id": "workspace_id",
  "assistant_id": "asst_...",
  "instructions": "New instructions for the assistant"
}
```

**Response:**
```json
{
  "success": true
}
```

### Knowledge Base (`/api/knowledge-base`)

#### 1. Get Documents
**GET** `/api/knowledge-base/:workspaceId`

Retrieves all knowledge base documents for a workspace.

**Response:**
```json
{
  "documents": [
    {
      "id": "document_id",
      "name": "filename.pdf",
      "file_type": "application/pdf",
      "file_size": 1024,
      "status": "processed",
      "workspace_id": "workspace_id",
      "created_at": "2024-01-01T00:00:00.000Z",
      "updated_at": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

#### 2. Upload Document
**POST** `/api/knowledge-base/:workspaceId/upload`

Uploads a document to the knowledge base.

**Request:** Multipart form data
- `file`: The file to upload

**Response:**
```json
{
  "document": {
    "id": "document_id",
    "name": "filename.pdf",
    "file_type": "application/pdf",
    "file_size": 1024,
    "status": "processed",
    "workspace_id": "workspace_id",
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

#### 3. Scrape Website
**POST** `/api/knowledge-base/:workspaceId/scrape`

Scrapes a website and adds it to the knowledge base.

**Request Body:**
```json
{
  "url": "https://example.com"
}
```

**Response:**
```json
{
  "document": {
    "id": "document_id",
    "name": "Example_Website.md",
    "file_type": "text/markdown",
    "file_size": 1024,
    "status": "processed",
    "workspace_id": "workspace_id",
    "url": "https://example.com",
    "title": "Example Website",
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

#### 4. Delete Document
**DELETE** `/api/knowledge-base/:workspaceId/:documentId`

Deletes a document from the knowledge base.

**Response:**
```json
{
  "success": true
}
```

### Workspaces (`/api/workspaces`)

#### Create Workspace with Assistant
**POST** `/api/workspaces`

Creates a new workspace with optional assistant initialization.

**Request Body:**
```json
{
  "name": "Workspace Name",
  "initialize_assistant": true
}
```

**Response:**
```json
{
  "workspace": {
    "id": "workspace_id",
    "name": "Workspace Name",
    "owner_id": "user_id",
    "assistant_id": "asst_...",
    "vector_store_id": "vs_...",
    "credits": 0,
    "subscription_plan": null,
    "subscription_end": null,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

## Features

### 1. File Upload Support
- Supports PDF, DOCX, TXT, MD, and other text-based files
- 10MB file size limit
- Automatic processing and vectorization

### 2. Website Scraping
- Uses Firecrawl API for reliable website scraping
- Extracts main content in markdown format
- Automatic title extraction and filename generation

### 3. AI Assistant
- GPT-4o-mini model for cost-effective responses
- File search capabilities for knowledge base queries
- Human escalation support
- Thread management for conversation continuity

### 4. Credit System
- Automatic credit deduction for AI interactions
- Credit checking before processing requests
- Payment required responses for insufficient credits

### 5. Contact Management
- Automatic contact creation from email addresses
- Anonymous user support with session IDs
- Thread-to-contact mapping

### 6. Security
- Authentication required for all admin operations
- Workspace-level access control
- Admin-only operations for sensitive functions

## Error Handling

All endpoints include comprehensive error handling:

- **400 Bad Request**: Invalid input data
- **401 Unauthorized**: Missing or invalid authentication
- **403 Forbidden**: Insufficient permissions
- **404 Not Found**: Resource not found
- **402 Payment Required**: Insufficient credits
- **500 Internal Server Error**: Server-side errors

## Usage Examples

### Frontend Integration

```javascript
// Initialize assistant
const response = await fetch('/api/ai/initialize-assistant', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({
    workspace_id: 'workspace_id',
    workspace_name: 'My Workspace'
  })
});

// Upload file
const formData = new FormData();
formData.append('file', file);
formData.append('workspace_id', 'workspace_id');

const uploadResponse = await fetch('/api/ai/upload-knowledge-file', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});

// Chat with assistant
const chatResponse = await fetch('/api/ai/chat-with-assistant', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    message: 'Hello, how can you help me?',
    workspace_id: 'workspace_id'
  })
});
```

## Migration from Supabase

This implementation replaces all Supabase functions with equivalent backend endpoints:

- `upload-knowledge-file` → `/api/ai/upload-knowledge-file`
- `initialize-assistant` → `/api/ai/initialize-assistant`
- `scrape-website` → `/api/ai/scrape-website`
- `chat-with-assistant` → `/api/ai/chat-with-assistant`
- `delete-knowledge-file` → `/api/ai/delete-knowledge-file`
- `get-user-thread` → `/api/ai/get-user-thread`
- `update-ai-agent` → `/api/ai/update-ai-agent`

All functionality has been preserved and enhanced with better error handling and MongoDB integration. 