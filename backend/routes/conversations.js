import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import ContactInteraction from '../models/ContactInteraction.js';
import UserThread from '../models/UserThread.js';
import WorkspaceMember from '../models/WorkspaceMember.js';

const router = express.Router();

// Get all conversations for a workspace
router.get('/:workspaceId', authenticateToken, async (req, res) => {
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

    const interactions = await ContactInteraction.find({ workspace_id: workspaceId })
      .populate('contact_id', 'name email avatar_url')
      .sort({ createdAt: -1 });

    res.json({
      conversations: interactions.map(interaction => ({
        id: interaction._id.toString(),
        contact_id: interaction.contact_id ? {
          id: interaction.contact_id._id.toString(),
          name: interaction.contact_id.name,
          email: interaction.contact_id.email,
          avatar_url: interaction.contact_id.avatar_url
        } : null,
        thread_id: interaction.thread_id,
        interaction_type: interaction.interaction_type,
        subject: interaction.subject,
        content: interaction.content,
        status: interaction.status,
        metadata: interaction.metadata,
        created_at: interaction.createdAt,
        updated_at: interaction.updatedAt
      }))
    });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Failed to get conversations' });
  }
});

// Create a new conversation/interaction
router.post('/:workspaceId', [
  authenticateToken,
  body('interaction_type').isIn(['email', 'chat', 'whatsapp', 'phone']),
  body('content').trim().isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { contact_id, thread_id, interaction_type, subject, content, metadata } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const interaction = new ContactInteraction({
      workspace_id: workspaceId,
      contact_id,
      thread_id,
      interaction_type,
      subject,
      content,
      metadata
    });

    await interaction.save();

    res.status(201).json({
      interaction: {
        id: interaction._id.toString(),
        contact_id: interaction.contact_id,
        thread_id: interaction.thread_id,
        interaction_type: interaction.interaction_type,
        subject: interaction.subject,
        content: interaction.content,
        status: interaction.status,
        metadata: interaction.metadata,
        created_at: interaction.createdAt,
        updated_at: interaction.updatedAt
      }
    });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

// Update conversation status
router.put('/:workspaceId/:interactionId', [
  authenticateToken,
  body('status').isIn(['pending', 'in_progress', 'completed', 'closed'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId, interactionId } = req.params;
    const { status, content, metadata } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const interaction = await ContactInteraction.findOne({
      _id: interactionId,
      workspace_id: workspaceId
    });

    if (!interaction) {
      return res.status(404).json({ error: 'Interaction not found' });
    }

    // Update fields
    if (status) interaction.status = status;
    if (content) interaction.content = content;
    if (metadata) interaction.metadata = metadata;

    await interaction.save();

    res.json({
      interaction: {
        id: interaction._id.toString(),
        contact_id: interaction.contact_id,
        thread_id: interaction.thread_id,
        interaction_type: interaction.interaction_type,
        subject: interaction.subject,
        content: interaction.content,
        status: interaction.status,
        metadata: interaction.metadata,
        created_at: interaction.createdAt,
        updated_at: interaction.updatedAt
      }
    });
  } catch (error) {
    console.error('Update conversation error:', error);
    res.status(500).json({ error: 'Failed to update conversation' });
  }
});

// Get conversations by thread
router.get('/:workspaceId/thread/:threadId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId, threadId } = req.params;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const interactions = await ContactInteraction.find({
      workspace_id: workspaceId,
      thread_id: threadId
    })
    .populate('contact_id', 'name email avatar_url')
    .sort({ createdAt: 1 });

    res.json({
      conversations: interactions.map(interaction => ({
        id: interaction._id.toString(),
        contact_id: interaction.contact_id ? {
          id: interaction.contact_id._id.toString(),
          name: interaction.contact_id.name,
          email: interaction.contact_id.email,
          avatar_url: interaction.contact_id.avatar_url
        } : null,
        thread_id: interaction.thread_id,
        interaction_type: interaction.interaction_type,
        subject: interaction.subject,
        content: interaction.content,
        status: interaction.status,
        metadata: interaction.metadata,
        created_at: interaction.createdAt,
        updated_at: interaction.updatedAt
      }))
    });
  } catch (error) {
    console.error('Get thread conversations error:', error);
    res.status(500).json({ error: 'Failed to get thread conversations' });
  }
});

// Create or get user thread
router.post('/:workspaceId/thread', [
  authenticateToken,
  body('thread_id').isString(),
  body('contact_id').optional().isMongoId(),
  body('session_id').optional().isString(),
  body('is_anonymous').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { thread_id, contact_id, session_id, is_anonymous } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Check if thread already exists
    let userThread = await UserThread.findOne({ thread_id });

    if (!userThread) {
      // Create new thread
      userThread = new UserThread({
        workspace_id: workspaceId,
        thread_id,
        contact_id,
        session_id,
        is_anonymous: is_anonymous || false
      });

      await userThread.save();
    }

    res.json({
      thread: {
        id: userThread._id.toString(),
        thread_id: userThread.thread_id,
        contact_id: userThread.contact_id,
        session_id: userThread.session_id,
        is_anonymous: userThread.is_anonymous,
        created_at: userThread.createdAt,
        updated_at: userThread.updatedAt
      }
    });
  } catch (error) {
    console.error('Create/get thread error:', error);
    res.status(500).json({ error: 'Failed to create/get thread' });
  }
});

export default router; 