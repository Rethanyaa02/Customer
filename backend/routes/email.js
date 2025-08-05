import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import EmailConfig from '../models/EmailConfig.js';
import ContactInteraction from '../models/ContactInteraction.js';
import nodemailer from 'nodemailer';

const router = express.Router();

// Get IMAP/SMTP configuration for a workspace
router.get('/:workspaceId/config', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get email configuration from database
    let config = await EmailConfig.findOne({ workspace_id: workspaceId });
    
    if (!config) {
      // Create default config if none exists
      config = new EmailConfig({
        workspace_id: workspaceId,
        sender_name: '',
        sender_email: '',
        username: '',
        password: '',
        smtp_host: '',
        smtp_port: 587,
        imap_host: '',
        imap_port: 993,
        auto_reply_enabled: false,
        auto_reply_delay_minutes: 60,
        auto_close_enabled: false,
        auto_close_duration: 1440
      });
      await config.save();
    }

    res.json({ 
      config: {
        id: config._id.toString(),
        workspace_id: config.workspace_id.toString(),
        sender_name: config.sender_name,
        sender_email: config.sender_email,
        username: config.username,
        password: config.password,
        smtp_host: config.smtp_host,
        smtp_port: config.smtp_port,
        smtp_secure: config.smtp_secure,
        imap_host: config.imap_host,
        imap_port: config.imap_port,
        imap_secure: config.imap_secure,
        auto_reply_enabled: config.auto_reply_enabled,
        auto_reply_delay_minutes: config.auto_reply_delay_minutes,
        auto_close_enabled: config.auto_close_enabled,
        auto_close_duration: config.auto_close_duration,
        is_verified: config.is_verified,
        domain_status: config.domain_status,
        sender_verified: config.sender_verified
      }
    });
  } catch (error) {
    console.error('Get email config error:', error);
    res.status(500).json({ error: 'Failed to get email configuration' });
  }
});

// Update IMAP/SMTP configuration for a workspace
router.put('/:workspaceId/config', [
  authenticateToken,
  body('sender_email').isEmail(),
  body('smtp_host').notEmpty(),
  body('imap_host').notEmpty(),
  body('smtp_port').optional().isInt({ min: 1, max: 65535 }),
  body('imap_port').optional().isInt({ min: 1, max: 65535 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const {
      sender_name,
      sender_email,
      username,
      password,
      smtp_host,
      smtp_port,
      imap_host,
      imap_port,
      auto_reply_enabled,
      auto_reply_delay_minutes,
      auto_close_enabled,
      auto_close_duration
    } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update or create email configuration in database
    let config = await EmailConfig.findOne({ workspace_id: workspaceId });
    
    if (!config) {
      config = new EmailConfig({ workspace_id: workspaceId });
    }

    // Update fields
    config.sender_name = sender_name || '';
    config.sender_email = sender_email;
    config.username = username || '';
    config.password = password || '';
    config.smtp_host = smtp_host;
    config.smtp_port = smtp_port || 587;
    config.smtp_secure = smtp_port === 465; // Auto-detect secure based on port
    config.imap_host = imap_host;
    config.imap_port = imap_port || 993;
    config.imap_secure = imap_port === 993; // Auto-detect secure based on port
    config.auto_reply_enabled = auto_reply_enabled || false;
    config.auto_reply_delay_minutes = auto_reply_delay_minutes || 60;
    config.auto_close_enabled = auto_close_enabled || false;
    config.auto_close_duration = auto_close_duration || 1440;

    await config.save();

    res.json({
      message: 'Email configuration updated successfully',
      config: {
        id: config._id.toString(),
        workspace_id: config.workspace_id.toString(),
        sender_name: config.sender_name,
        sender_email: config.sender_email,
        username: config.username,
        password: config.password,
        smtp_host: config.smtp_host,
        smtp_port: config.smtp_port,
        smtp_secure: config.smtp_secure,
        imap_host: config.imap_host,
        imap_port: config.imap_port,
        imap_secure: config.imap_secure,
        auto_reply_enabled: config.auto_reply_enabled,
        auto_reply_delay_minutes: config.auto_reply_delay_minutes,
        auto_close_enabled: config.auto_close_enabled,
        auto_close_duration: config.auto_close_duration,
        is_verified: config.is_verified,
        domain_status: config.domain_status,
        sender_verified: config.sender_verified
      }
    });
  } catch (error) {
    console.error('Update email config error:', error);
    res.status(500).json({ error: 'Failed to update email configuration' });
  }
});

// Send email
router.post('/:workspaceId/send', [
  authenticateToken,
  body('to').isEmail(),
  body('subject').trim().isLength({ min: 1, max: 200 }),
  body('body').trim().isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { to, subject, body, html_body, thread_id, contact_id } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get email configuration
    const emailConfig = await EmailConfig.findOne({ 
      workspace_id: workspaceId,
      is_verified: true 
    });

    if (!emailConfig) {
      return res.status(400).json({ 
        error: 'Email configuration not found or not verified. Please configure your email settings first.' 
      });
    }

    // Create SMTP transporter
    const transporter = nodemailer.createTransporter({
      host: emailConfig.smtp_host,
      port: emailConfig.smtp_port,
      secure: emailConfig.smtp_secure,
      auth: {
        user: emailConfig.username || emailConfig.sender_email,
        pass: emailConfig.password,
      },
    });

    // Prepare email headers
    const emailHeaders = {
      from: `"${emailConfig.sender_name || 'Support Team'}" <${emailConfig.sender_email}>`,
      to,
      subject,
      text: body,
    };

    // Add HTML content if provided
    if (html_body) {
      emailHeaders.html = html_body;
    }

    // Add thread ID to headers for tracking
    if (thread_id) {
      emailHeaders['X-Thread-ID'] = thread_id;
    }

    console.log('Sending email with configuration:', {
      workspace_id: workspaceId,
      to,
      subject,
      thread_id,
      contact_id
    });

    // Send the email
    const info = await transporter.sendMail(emailHeaders);

    // Store the sent email interaction in the database
    const interaction = new ContactInteraction({
      workspace_id: workspaceId,
      contact_id,
      thread_id,
      interaction_type: 'email',
      subject,
      content: html_body || body,
      status: 'completed',
      metadata: {
        sender: 'agent',
        message_id: info.messageId,
        smtp_response: info.response,
        is_outbound: true,
        email_headers: emailHeaders
      }
    });

    await interaction.save();

    console.log('✅ Email sent successfully:', info.messageId);

    res.json({
      message: 'Email sent successfully',
      email_id: info.messageId,
      response: info.response
    });
  } catch (error) {
    console.error('Send email error:', error);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

export default router; 