# Email SMTP Setup Flow Documentation

## Overview
This document outlines the complete flow for setting up email SMTP functionality in the CSA (Customer Support Assistant) application. The system supports both Resend domain-based email sending and traditional IMAP/SMTP configurations.

## Architecture Components

### 1. Database Tables

#### `workspace_email_sending_configs`
- **Purpose**: Stores Resend domain-based email sending configurations
- **Key Fields**:
  - `workspace_id`: Reference to workspace
  - `sending_domain`: Domain for sending emails (e.g., support.yourcompany.com)
  - `sending_email`: Email address for sending (e.g., support@yourcompany.com)
  - `resend_domain_id`: Resend API domain ID
  - `domain_status`: Status of domain verification (pending, verified, failed)
  - `sender_verified`: Boolean indicating if sender is verified

#### `workspace_imap_smtp_configs`
- **Purpose**: Stores traditional IMAP/SMTP configurations
- **Key Fields**:
  - `workspace_id`: Reference to workspace
  - `sender_name`: Display name for sender
  - `sender_email`: Email address for sending
  - `username`: SMTP username
  - `password`: SMTP password/app password
  - `smtp_host`: SMTP server hostname
  - `smtp_port`: SMTP server port
  - `imap_host`: IMAP server hostname
  - `imap_port`: IMAP server port
  - `auto_reply_enabled`: Enable automatic replies
  - `auto_reply_delay_minutes`: Delay before auto-reply
  - `auto_close_enabled`: Enable auto-close conversations
  - `auto_close_duration`: Duration before auto-close

### 2. Backend Functions

#### `setup-resend-domain`
- **Purpose**: Sets up a custom domain for email sending via Resend
- **Flow**:
  1. Receives domain and email configuration
  2. Creates domain in Resend API
  3. Stores configuration in `workspace_email_sending_configs`
  4. Returns domain ID and pending status

#### `check-resend-domain-status`
- **Purpose**: Verifies domain status and updates database
- **Flow**:
  1. Calls Resend API to verify domain
  2. Checks DNS records and verification status
  3. Updates `domain_status` and `sender_verified` fields
  4. Returns verification status and DNS records

#### `send-smtp-email`
- **Purpose**: Sends emails using configured SMTP settings
- **Flow**:
  1. Retrieves workspace email configuration
  2. Creates Nodemailer transporter with SMTP settings
  3. Sends email with proper headers and threading
  4. Stores email interaction in `contact_interactions`
  5. Returns message ID and response

#### `send-email-reply`
- **Purpose**: Sends email replies with proper threading
- **Flow**:
  1. Retrieves SMTP configuration
  2. Formats subject with RE: prefix
  3. Calls `send-smtp-email` function
  4. Returns success status

#### `email-webhook`
- **Purpose**: Processes incoming emails via Cloudmailin
- **Flow**:
  1. Receives email payload from Cloudmailin
  2. Extracts sender information and content
  3. Creates or finds contact in database
  4. Stores email interaction
  5. Handles forwarding verification emails

### 3. Frontend Components

#### `ImapSmtpConfig.tsx`
- **Purpose**: UI for configuring IMAP/SMTP settings
- **Features**:
  - Form for SMTP/IMAP configuration
  - Auto-reply settings
  - Auto-close conversation settings
  - Real-time validation
  - Save/update functionality

## Setup Flow

### Option 1: Resend Domain Setup (Recommended)

#### Step 1: Domain Configuration
1. User navigates to email settings
2. Enters custom domain (e.g., support.yourcompany.com)
3. Enters sending email (e.g., support@yourcompany.com)
4. System calls `setup-resend-domain` function

#### Step 2: Domain Verification
1. Resend creates domain and provides DNS records
2. User configures DNS records on their domain provider
3. System periodically calls `check-resend-domain-status`
4. Once verified, `domain_status` becomes "verified"

#### Step 3: Email Sending
1. System uses verified domain for sending emails
2. Emails are sent via Resend API with custom domain
3. Proper threading and headers are maintained

### Option 2: Traditional SMTP Setup

#### Step 1: SMTP Configuration
1. User navigates to IMAP/SMTP settings
2. Enters SMTP server details:
   - Host (e.g., smtp.gmail.com)
   - Port (e.g., 587)
   - Username (email or app username)
   - Password (email password or app password)
3. Enters IMAP server details for receiving emails
4. System saves configuration to `workspace_imap_smtp_configs`

#### Step 2: Email Sending
1. System creates Nodemailer transporter
2. Sends emails using configured SMTP settings
3. Stores email interactions in database

#### Step 3: Email Receiving
1. User configures email forwarding to Cloudmailin
2. Cloudmailin forwards emails to `email-webhook`
3. System processes incoming emails and creates interactions

## Email Processing Flow

### Incoming Emails
1. **Webhook Reception**: `email-webhook` receives email from Cloudmailin
2. **Workspace Matching**: System finds workspace based on Cloudmailin address
3. **Contact Creation**: Creates or finds contact based on sender email
4. **Interaction Storage**: Stores email as interaction in database
5. **Forwarding Detection**: Detects and handles forwarding verification emails

### Outgoing Emails
1. **Configuration Retrieval**: System gets email configuration for workspace
2. **SMTP Setup**: Creates transporter with SMTP settings
3. **Email Preparation**: Formats email with proper headers and threading
4. **Sending**: Sends email via SMTP
5. **Interaction Storage**: Stores sent email as interaction

## Auto-Reply and Auto-Close Features

### Auto-Reply Configuration
- **Enabled**: Toggle to enable automatic replies
- **Delay**: Configurable delay before sending auto-reply (15 min to 24 hours)
- **AI Integration**: Uses AI to generate responses based on knowledge base
- **Monitoring**: Requires manual monitoring for quality assurance

### Auto-Close Configuration
- **Enabled**: Toggle to enable automatic conversation closure
- **Duration**: Configurable inactivity period (1 hour to 1 week)
- **Resolution**: Automatically marks conversations as resolved

## Security and Permissions

### Row Level Security (RLS)
- All email configuration tables have RLS enabled
- Users can only access configurations for their workspace
- Admin/agent roles required for configuration changes

### API Security
- All functions require proper authentication
- CORS headers configured for cross-origin requests
- Environment variables for sensitive API keys

## Error Handling

### Common Error Scenarios
1. **Invalid SMTP Configuration**: Returns 404 with configuration error
2. **Domain Verification Failed**: Returns failed status with DNS record details
3. **Email Send Failure**: Returns 500 with error details
4. **Missing Configuration**: Returns 404 with setup instructions

### Logging
- All functions include comprehensive logging
- Error details logged for debugging
- Success confirmations logged for monitoring

## Best Practices

### SMTP Configuration
1. Use app passwords for Gmail/Outlook
2. Enable 2FA on email accounts
3. Use secure ports (587 for TLS, 465 for SSL)
4. Test configuration before production use

### Domain Setup
1. Verify DNS records thoroughly
2. Monitor domain verification status
3. Keep domain registration active
4. Use subdomains for email (e.g., support.yourcompany.com)

### Monitoring
1. Monitor email delivery rates
2. Check for bounced emails
3. Review auto-reply quality
4. Monitor conversation closure rates

## Integration Points

### External Services
- **Resend**: Domain management and email sending
- **Cloudmailin**: Email forwarding and webhook processing
- **Nodemailer**: SMTP email sending

### Internal Systems
- **Contact Management**: Automatic contact creation from emails
- **Conversation Threading**: Email threading via message IDs
- **AI Assistant**: Integration for auto-replies
- **Knowledge Base**: Content for auto-reply generation

This setup provides a robust, scalable email system that supports both modern domain-based sending and traditional SMTP configurations, with comprehensive automation features for customer support workflows. 