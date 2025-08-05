# Adya MongoDB Backend

This is the MongoDB backend for the Adya application, replacing the previous Supabase implementation.

## Features

- **Authentication**: JWT-based authentication with dummy OTP (888999)
- **Workspace Management**: Multi-tenant workspace system with role-based access
- **Contact Management**: CRUD operations for contacts
- **Conversation Management**: Track and manage customer interactions
- **Widget Configuration**: Chat widget settings and customization
- **Email Integration**: SMTP/IMAP configuration and email sending
- **WhatsApp Integration**: WhatsApp Business API integration
- **Knowledge Base**: Document management for AI training
- **Workflows**: Automated workflow system (placeholder)

## Prerequisites

- Node.js (v16 or higher)
- MongoDB (v5 or higher)
- npm or yarn

## Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file (or use `config.env`):
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/adya
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
```

4. Start MongoDB (if not already running):
```bash
# On Windows
mongod

# On macOS with Homebrew
brew services start mongodb-community

# On Linux
sudo systemctl start mongod
```

5. Start the development server:
```bash
npm run dev
```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication
- `POST /api/auth/send-otp` - Send OTP (dummy: 888999)
- `POST /api/auth/verify-otp` - Verify OTP and authenticate
- `GET /api/auth/me` - Get current user
- `POST /api/auth/signout` - Sign out

### Workspaces
- `GET /api/workspaces` - Get user's workspaces
- `GET /api/workspaces/:id` - Get specific workspace
- `POST /api/workspaces` - Create new workspace
- `PUT /api/workspaces/:id` - Update workspace
- `DELETE /api/workspaces/:id` - Delete workspace
- `GET /api/workspaces/:id/members` - Get workspace members

### Contacts
- `GET /api/contacts/:workspaceId` - Get workspace contacts
- `POST /api/contacts/:workspaceId` - Create contact
- `PUT /api/contacts/:workspaceId/:contactId` - Update contact
- `DELETE /api/contacts/:workspaceId/:contactId` - Delete contact

### Conversations
- `GET /api/conversations/:workspaceId` - Get workspace conversations
- `POST /api/conversations/:workspaceId` - Create conversation
- `PUT /api/conversations/:workspaceId/:interactionId` - Update conversation
- `GET /api/conversations/:workspaceId/thread/:threadId` - Get thread conversations
- `POST /api/conversations/:workspaceId/thread` - Create/get user thread

### Widget
- `GET /api/widget/:workspaceId` - Get widget configuration
- `PUT /api/widget/:workspaceId` - Update widget configuration

### Email
- `GET /api/email/:workspaceId/config` - Get email configuration
- `PUT /api/email/:workspaceId/config` - Update email configuration
- `POST /api/email/:workspaceId/send` - Send email

### WhatsApp
- `GET /api/whatsapp/:workspaceId/config` - Get WhatsApp configuration
- `PUT /api/whatsapp/:workspaceId/config` - Update WhatsApp configuration
- `POST /api/whatsapp/:workspaceId/webhook` - WhatsApp webhook
- `POST /api/whatsapp/:workspaceId/send` - Send WhatsApp message

### Knowledge Base
- `GET /api/knowledge-base/:workspaceId` - Get knowledge base documents
- `POST /api/knowledge-base/:workspaceId/upload` - Upload document

### Workflows
- `GET /api/workflows/:workspaceId` - Get workflows
- `POST /api/workflows/:workspaceId` - Create workflow

## Database Schema

### Users
- `email` (unique)
- `full_name`
- `avatar_url`
- `phone`
- `company`
- `launch_offer`
- `is_verified`
- `last_login`

### Workspaces
- `name`
- `owner_id`
- `ai_agent_config`
- `assistant_id`
- `vector_store_id`
- `credits`
- `subscription_plan`
- `subscription_end`

### Workspace Members
- `workspace_id`
- `user_id`
- `role` (admin, agent, viewer)
- `invited_at`
- `invited_by`
- `joined_at`

### Contacts
- `workspace_id`
- `name`
- `email`
- `phone`
- `avatar_url`
- `external_id`
- `status`
- `tags`
- `metadata`

### Contact Interactions
- `workspace_id`
- `contact_id`
- `thread_id`
- `interaction_type`
- `subject`
- `content`
- `status`
- `metadata`

### User Threads
- `workspace_id`
- `thread_id`
- `contact_id`
- `session_id`
- `is_anonymous`

### Widget Configurations
- `workspace_id`
- `assistant_name`
- `opening_message`
- `bubble_color`
- `position`
- `window_size`
- `profile_image_url`
- `require_user_identification`

## Authentication

The backend uses JWT tokens for authentication. The dummy OTP is `888999` for development purposes.

### Token Format
```json
{
  "userId": "user_id",
  "email": "user@example.com",
  "fullName": "User Name"
}
```

### Authorization Header
```
Authorization: Bearer <jwt_token>
```

## Development

### Running in Development Mode
```bash
npm run dev
```

### Running in Production
```bash
npm start
```

### Environment Variables
- `PORT`: Server port (default: 5000)
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `NODE_ENV`: Environment (development/production)
- `CORS_ORIGIN`: Allowed CORS origin

## Security Features

- JWT-based authentication
- Role-based access control
- Input validation with express-validator
- Rate limiting
- CORS protection
- Helmet.js security headers

## Notes

- This is a replacement for the Supabase backend
- The OTP is hardcoded as `888999` for development
- Some features (workflows, knowledge base) are placeholder implementations
- Email and WhatsApp integrations are basic implementations
- The frontend will need to be updated to use these new API endpoints 