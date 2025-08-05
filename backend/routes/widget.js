import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import WidgetConfiguration from '../models/WidgetConfiguration.js';
import WorkspaceMember from '../models/WorkspaceMember.js';

const router = express.Router();

// Get widget configuration for a workspace
router.get('/:workspaceId', async (req, res) => {
  try {
    const { workspaceId } = req.params;

    let widgetConfig = await WidgetConfiguration.findOne({ workspace_id: workspaceId });

    if (!widgetConfig) {
      // Create default configuration if none exists
      widgetConfig = new WidgetConfiguration({
        workspace_id: workspaceId
      });
      await widgetConfig.save();
    }

    res.json({
      widget_config: {
        id: widgetConfig._id.toString(),
        workspace_id: widgetConfig.workspace_id.toString(),
        assistant_name: widgetConfig.assistant_name,
        opening_message: widgetConfig.opening_message,
        bubble_color: widgetConfig.bubble_color,
        position: widgetConfig.position,
        window_size: widgetConfig.window_size,
        profile_image_url: widgetConfig.profile_image_url,
        require_user_identification: widgetConfig.require_user_identification,
        created_at: widgetConfig.createdAt,
        updated_at: widgetConfig.updatedAt
      }
    });
  } catch (error) {
    console.error('Get widget config error:', error);
    res.status(500).json({ error: 'Failed to get widget configuration' });
  }
});

// Update widget configuration
router.put('/:workspaceId', [
  authenticateToken,
  body('assistant_name').optional().trim().isLength({ min: 1, max: 100 }),
  body('opening_message').optional().trim().isLength({ min: 1, max: 500 }),
  body('bubble_color').optional().isHexColor(),
  body('position').optional().isIn(['bottom-right', 'bottom-left', 'top-right', 'top-left']),
  body('window_size').optional().isIn(['small', 'medium', 'large']),
  body('require_user_identification').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const {
      assistant_name,
      opening_message,
      bubble_color,
      position,
      window_size,
      profile_image_url,
      require_user_identification
    } = req.body;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    let widgetConfig = await WidgetConfiguration.findOne({ workspace_id: workspaceId });

    if (!widgetConfig) {
      widgetConfig = new WidgetConfiguration({ workspace_id: workspaceId });
    }

    // Update fields
    if (assistant_name) widgetConfig.assistant_name = assistant_name;
    if (opening_message) widgetConfig.opening_message = opening_message;
    if (bubble_color) widgetConfig.bubble_color = bubble_color;
    if (position) widgetConfig.position = position;
    if (window_size) widgetConfig.window_size = window_size;
    if (profile_image_url !== undefined) widgetConfig.profile_image_url = profile_image_url;
    if (require_user_identification !== undefined) widgetConfig.require_user_identification = require_user_identification;

    await widgetConfig.save();

    res.json({
      widget_config: {
        id: widgetConfig._id.toString(),
        workspace_id: widgetConfig.workspace_id.toString(),
        assistant_name: widgetConfig.assistant_name,
        opening_message: widgetConfig.opening_message,
        bubble_color: widgetConfig.bubble_color,
        position: widgetConfig.position,
        window_size: widgetConfig.window_size,
        profile_image_url: widgetConfig.profile_image_url,
        require_user_identification: widgetConfig.require_user_identification,
        created_at: widgetConfig.createdAt,
        updated_at: widgetConfig.updatedAt
      }
    });
  } catch (error) {
    console.error('Update widget config error:', error);
    res.status(500).json({ error: 'Failed to update widget configuration' });
  }
});

export default router; 