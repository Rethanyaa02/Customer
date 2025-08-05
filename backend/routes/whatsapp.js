import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import WhatsAppConfig from '../models/WhatsAppConfig.js';
import ContactInteraction from '../models/ContactInteraction.js';
import Contact from '../models/Contact.js';

const router = express.Router();

// Get WhatsApp configuration for a workspace
router.get('/:workspaceId/config', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Get WhatsApp configuration from database
    let config = await WhatsAppConfig.findOne({ workspace_id: workspaceId });
    
    if (!config) {
      // Create default config if none exists
      config = new WhatsAppConfig({
        workspace_id: workspaceId,
        phone_number_id: '',
        access_token: '',
        webhook_verify_token: `token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        status: 'disconnected'
      });
      await config.save();
    }

    res.json({
      config: {
        id: config._id.toString(),
        workspace_id: config.workspace_id.toString(),
        phone_number_id: config.phone_number_id,
        access_token: config.access_token,
        webhook_verify_token: config.webhook_verify_token,
        status: config.status,
        is_verified: config.is_verified,
        phone_number: config.phone_number,
        business_name: config.business_name,
        webhook_url: config.webhook_url
      }
    });
  } catch (error) {
    console.error('Get WhatsApp config error:', error);
    res.status(500).json({ error: 'Failed to get WhatsApp configuration' });
  }
});

// Update WhatsApp configuration
router.put('/:workspaceId/config', [
  authenticateToken,
  body('access_token').optional().isString(),
  body('phone_number_id').optional().isString(),
  body('webhook_verify_token').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Update or create WhatsApp configuration in database
    let config = await WhatsAppConfig.findOne({ workspace_id: workspaceId });
    
    if (!config) {
      config = new WhatsAppConfig({ workspace_id: workspaceId });
    }

    // Update fields
    if (req.body.phone_number_id) config.phone_number_id = req.body.phone_number_id;
    if (req.body.access_token) config.access_token = req.body.access_token;
    if (req.body.webhook_verify_token) config.webhook_verify_token = req.body.webhook_verify_token;
    if (req.body.status) config.status = req.body.status;
    if (req.body.phone_number) config.phone_number = req.body.phone_number;
    if (req.body.business_name) config.business_name = req.body.business_name;

    await config.save();

    res.json({
      message: 'WhatsApp configuration updated successfully',
      config: {
        id: config._id.toString(),
        workspace_id: config.workspace_id.toString(),
        phone_number_id: config.phone_number_id,
        access_token: config.access_token,
        webhook_verify_token: config.webhook_verify_token,
        status: config.status,
        is_verified: config.is_verified,
        phone_number: config.phone_number,
        business_name: config.business_name,
        webhook_url: config.webhook_url
      }
    });
  } catch (error) {
    console.error('Update WhatsApp config error:', error);
    res.status(500).json({ error: 'Failed to update WhatsApp configuration' });
  }
});

// WhatsApp webhook verification
router.get('/:workspaceId/webhook', async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;

    console.log('WhatsApp webhook verification attempt:', { 
      mode, 
      token, 
      challenge: challenge ? 'present' : 'missing',
      workspaceId 
    });

    if (mode === 'subscribe' && token && challenge) {
      // Find workspace with matching verify token
      const config = await WhatsAppConfig.findOne({
        workspace_id: workspaceId,
        webhook_verify_token: token
      });

      if (!config) {
        console.error('Invalid verify token:', token);
        return res.status(403).json({ error: 'Forbidden' });
      }

      console.log('Webhook verified for workspace:', workspaceId);
      return res.status(200).send(challenge);
    }

    console.log('Missing required parameters for verification');
    return res.status(400).json({ error: 'Bad Request' });
  } catch (error) {
    console.error('WhatsApp webhook verification error:', error);
    res.status(500).json({ error: 'Webhook verification failed' });
  }
});

// WhatsApp webhook
router.post('/:workspaceId/webhook', async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const body = req.body;

    console.log('WhatsApp webhook received:', { workspaceId, body });

    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    
    if (!value?.messages?.[0]) {
      console.log('No messages found in webhook payload');
      return res.json({ status: 'ok' });
    }

    const message = value.messages[0];
    const phoneNumberId = value.metadata?.phone_number_id;
    const fromNumber = message.from;
    const messageText = message.text?.body;

    if (!phoneNumberId || !messageText) {
      console.log('Missing phone number ID or message text');
      return res.json({ status: 'ok' });
    }

    // Find workspace configuration for this phone number
    const config = await WhatsAppConfig.findOne({ phone_number_id: phoneNumberId });
    if (!config) {
      console.log('No WhatsApp config found for phone number ID:', phoneNumberId);
      return res.json({ status: 'ok' });
    }

    // Find or create contact
    let contact = await Contact.findOne({
      workspace_id: config.workspace_id,
      phone: fromNumber
    });

    if (!contact) {
      contact = new Contact({
        workspace_id: config.workspace_id,
        name: `WhatsApp User ${fromNumber}`,
        phone: fromNumber,
        status: 'pending'
      });
      await contact.save();
    }

    // Store the incoming message
    const interaction = new ContactInteraction({
      workspace_id: config.workspace_id,
      contact_id: contact._id,
      thread_id: `whatsapp_${fromNumber}_${Date.now()}`,
      interaction_type: 'whatsapp',
      content: messageText,
      status: 'pending',
      metadata: {
        sender: 'customer',
        phone_number_id,
        from_number: fromNumber,
        message_id: message.id,
        message_type: message.type
      }
    });

    await interaction.save();

    console.log('WhatsApp message stored:', {
      workspace_id: config.workspace_id,
      contact_id: contact._id,
      message: messageText
    });

    res.json({ status: 'ok' });
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Send WhatsApp message
router.post('/:workspaceId/send', [
  authenticateToken,
  body('to').isMobilePhone(),
  body('message').trim().isLength({ min: 1, max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { to, message, thread_id, contact_id } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get WhatsApp configuration
    const whatsappConfig = await WhatsAppConfig.findOne({ 
      workspace_id: workspaceId,
      is_verified: true 
    });

    if (!whatsappConfig) {
      return res.status(400).json({ 
        error: 'WhatsApp configuration not found or not verified. Please configure your WhatsApp Business settings first.' 
      });
    }

    // Send message via WhatsApp Business API
    const response = await fetch(`https://graph.facebook.com/v18.0/${whatsappConfig.phone_number_id}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${whatsappConfig.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: {
          body: message
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('WhatsApp API error:', errorData);
      throw new Error(`WhatsApp API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const result = await response.json();

    // Store the sent message interaction
    const interaction = new ContactInteraction({
      workspace_id: workspaceId,
      contact_id,
      thread_id,
      interaction_type: 'whatsapp',
      content: message,
      status: 'completed',
      metadata: {
        sender: 'agent',
        message_id: result.messages?.[0]?.id,
        whatsapp_response: result,
        is_outbound: true
      }
    });

    await interaction.save();

    console.log('✅ WhatsApp message sent successfully:', result.messages?.[0]?.id);

    res.json({
      message: 'WhatsApp message sent successfully',
      message_id: result.messages?.[0]?.id
    });
  } catch (error) {
    console.error('Send WhatsApp message error:', error);
    res.status(500).json({ error: 'Failed to send WhatsApp message' });
  }
});

export default router; 