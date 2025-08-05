import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import WorkspaceMember from '../models/WorkspaceMember.js';

const router = express.Router();

// Get all workflows for a workspace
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

    // For now, return empty array - workflows can be implemented later
    res.json({ workflows: [] });
  } catch (error) {
    console.error('Get workflows error:', error);
    res.status(500).json({ error: 'Failed to get workflows' });
  }
});

// Create a new workflow
router.post('/:workspaceId', [
  authenticateToken,
  body('name').trim().isLength({ min: 1, max: 100 })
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

    // For now, return a placeholder response
    res.status(201).json({
      workflow: {
        id: 'placeholder-id',
        name: req.body.name,
        description: req.body.description || null,
        is_active: true,
        workspace_id: workspaceId,
        created_at: new Date(),
        updated_at: new Date()
      }
    });
  } catch (error) {
    console.error('Create workflow error:', error);
    res.status(500).json({ error: 'Failed to create workflow' });
  }
});

export default router; 