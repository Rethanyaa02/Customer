import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import Workspace from '../models/Workspace.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import User from '../models/User.js';

const router = express.Router();

// Get all workspaces for the authenticated user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const memberships = await WorkspaceMember.find({ user_id: req.user.userId })
      .populate('workspace_id')
      .sort({ createdAt: -1 });

    const workspaces = memberships.map(membership => ({
      id: membership.workspace_id._id.toString(),
      name: membership.workspace_id.name,
      role: membership.role,
      assistant_id: membership.workspace_id.assistant_id,
      vector_store_id: membership.workspace_id.vector_store_id,
      credits: membership.workspace_id.credits,
      subscription_plan: membership.workspace_id.subscription_plan,
      subscription_end: membership.workspace_id.subscription_end,
      created_at: membership.workspace_id.createdAt,
      updated_at: membership.workspace_id.updatedAt
    }));

    // If no workspaces exist, create a default one
    if (workspaces.length === 0) {
      console.log('No workspaces found for user, creating default workspace');
      console.log('User ID:', req.user.userId);
      
      try {
        // Get user details
        const user = await User.findById(req.user.userId);
        console.log('Found user:', user ? user.email : 'not found');
        
        if (!user) {
          return res.status(404).json({ error: 'User not found' });
        }

        // Create default workspace
        const workspaceData = {
          name: user.company || 'My Workspace',
          owner_id: req.user.userId,
          workspace_id: `workspace_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          credits: 100, // Give new accounts 100 credits by default
          subscription_plan: null,
          subscription_end: null
        };
        
        console.log('Creating workspace with data:', workspaceData);
        const workspace = new Workspace(workspaceData);

        await workspace.save();
        console.log('Workspace saved with ID:', workspace._id);

        // Add user as admin member of the workspace
        const workspaceMemberData = {
          workspace_id: workspace._id,
          user_id: req.user.userId,
          role: 'admin',
          joined_at: new Date()
        };
        
        console.log('Creating workspace member with data:', workspaceMemberData);
        const workspaceMember = new WorkspaceMember(workspaceMemberData);

        await workspaceMember.save();
        console.log('Workspace member saved');

        // Return the newly created workspace
        const newWorkspace = {
          id: workspace._id.toString(),
          name: workspace.name,
          role: 'admin',
          assistant_id: workspace.assistant_id,
          vector_store_id: workspace.vector_store_id,
          credits: workspace.credits,
          subscription_plan: workspace.subscription_plan,
          subscription_end: workspace.subscription_end,
          created_at: workspace.createdAt,
          updated_at: workspace.updatedAt
        };

        return res.json({ workspaces: [newWorkspace] });
      } catch (error) {
        console.error('Error creating default workspace:', error);
        return res.status(500).json({ error: 'Failed to create default workspace' });
      }
    }

    res.json({ workspaces });
  } catch (error) {
    console.error('Get workspaces error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: 'Failed to get workspaces', details: error.message });
  }
});

// Add credits to workspace (for fixing existing workspaces with 0 credits)
router.post('/:workspaceId/add-credits', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { credits = 100 } = req.body;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Find workspace by workspace_id field (for UUIDs) or by _id (for ObjectIds)
    let workspace = await Workspace.findOne({ workspace_id: workspaceId });
    if (!workspace) {
      // Try finding by _id if it's a valid ObjectId
      if (workspaceId.match(/^[0-9a-fA-F]{24}$/)) {
        workspace = await Workspace.findById(workspaceId);
      }
    }

    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    // Add credits
    workspace.credits = (workspace.credits || 0) + credits;
    await workspace.save();

    res.json({
      success: true,
      message: `Added ${credits} credits to workspace`,
      credits: workspace.credits
    });

  } catch (error) {
    console.error('Add credits error:', error);
    res.status(500).json({ error: 'Failed to add credits' });
  }
});

// Get a specific workspace (Supabase-style with select parameter)
router.get('/:workspaceId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { select } = req.query; // Handle select parameter like Supabase

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Find workspace by workspace_id field (for UUIDs) or by _id (for ObjectIds)
    let workspace = await Workspace.findOne({ workspace_id: workspaceId });
    if (!workspace) {
      // Try finding by _id if it's a valid ObjectId
      if (workspaceId.match(/^[0-9a-fA-F]{24}$/)) {
        workspace = await Workspace.findById(workspaceId);
      }
    }

    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    // Handle select parameter like Supabase
    let responseData = {
      id: workspace._id.toString(),
      name: workspace.name,
      owner_id: workspace.owner_id,
      ai_agent_config: workspace.ai_agent_config,
      assistant_id: workspace.assistant_id,
      vector_store_id: workspace.vector_store_id,
      credits: workspace.credits,
      subscription_plan: workspace.subscription_plan,
      subscription_end: workspace.subscription_end,
      created_at: workspace.createdAt,
      updated_at: workspace.updatedAt
    };

    // If select parameter is provided, filter the response
    if (select) {
      const selectedFields = select.split(',');
      const filteredData = {};
      selectedFields.forEach(field => {
        if (responseData.hasOwnProperty(field)) {
          filteredData[field] = responseData[field];
        }
      });
      responseData = filteredData;
    }

    res.json({
      workspace: responseData
    });
  } catch (error) {
    console.error('Get workspace error:', error);
    res.status(500).json({ error: 'Failed to get workspace' });
  }
});

// Create a new workspace
router.post('/', [
  authenticateToken,
  body('name').trim().isLength({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, initialize_assistant = false } = req.body;

    const workspace = new Workspace({
      name,
      owner_id: req.user.userId,
      workspace_id: `workspace_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    });

    await workspace.save();

    // Add creator as admin member
    const membership = new WorkspaceMember({
      workspace_id: workspace._id,
      user_id: req.user.userId,
      role: 'admin',
      joined_at: new Date()
    });

    await membership.save();

    // Initialize assistant if requested
    if (initialize_assistant) {
      try {
        const response = await fetch(`${req.protocol}://${req.get('host')}/api/ai/initialize-assistant`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers.authorization
          },
          body: JSON.stringify({
            workspace_id: workspace._id.toString(),
            workspace_name: name
          })
        });

        if (response.ok) {
          const result = await response.json();
          workspace.assistant_id = result.assistant_id;
          workspace.vector_store_id = result.vector_store_id;
          await workspace.save();
        }
      } catch (error) {
        console.error('Failed to initialize assistant:', error);
        // Don't fail the workspace creation if assistant initialization fails
      }
    }

    res.status(201).json({
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        owner_id: workspace.owner_id,
        assistant_id: workspace.assistant_id,
        vector_store_id: workspace.vector_store_id,
        credits: workspace.credits,
        subscription_plan: workspace.subscription_plan,
        subscription_end: workspace.subscription_end,
        created_at: workspace.createdAt,
        updated_at: workspace.updatedAt
      }
    });
  } catch (error) {
    console.error('Create workspace error:', error);
    res.status(500).json({ error: 'Failed to create workspace' });
  }
});

// Update workspace
router.put('/:workspaceId', [
  authenticateToken,
  body('name').optional().trim().isLength({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { name, ai_agent_config, assistant_id, vector_store_id } = req.body;

    // Check if user is admin of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId,
      role: 'admin'
    });

    if (!membership) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Find workspace by workspace_id field (for UUIDs) or by _id (for ObjectIds)
    let workspace = await Workspace.findOne({ workspace_id: workspaceId });
    if (!workspace) {
      // Try finding by _id if it's a valid ObjectId
      if (workspaceId.match(/^[0-9a-fA-F]{24}$/)) {
        workspace = await Workspace.findById(workspaceId);
      }
    }

    if (!workspace) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    // Update fields
    if (name) workspace.name = name;
    if (ai_agent_config !== undefined) workspace.ai_agent_config = ai_agent_config;
    if (assistant_id !== undefined) workspace.assistant_id = assistant_id;
    if (vector_store_id !== undefined) workspace.vector_store_id = vector_store_id;

    await workspace.save();

    res.json({
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        owner_id: workspace.owner_id,
        ai_agent_config: workspace.ai_agent_config,
        assistant_id: workspace.assistant_id,
        vector_store_id: workspace.vector_store_id,
        credits: workspace.credits,
        subscription_plan: workspace.subscription_plan,
        subscription_end: workspace.subscription_end,
        created_at: workspace.createdAt,
        updated_at: workspace.updatedAt
      }
    });
  } catch (error) {
    console.error('Update workspace error:', error);
    res.status(500).json({ error: 'Failed to update workspace' });
  }
});

// Delete workspace
router.delete('/:workspaceId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;

    // Check if user is owner of this workspace
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      owner_id: req.user.userId
    });

    if (!workspace) {
      return res.status(403).json({ error: 'Owner access required' });
    }

    // Delete workspace and all related data
    await WorkspaceMember.deleteMany({ workspace_id: workspaceId });
    await workspace.deleteOne();

    res.json({ message: 'Workspace deleted successfully' });
  } catch (error) {
    console.error('Delete workspace error:', error);
    res.status(500).json({ error: 'Failed to delete workspace' });
  }
});

// Get workspace members
router.get('/:workspaceId/members', authenticateToken, async (req, res) => {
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

    const members = await WorkspaceMember.find({ workspace_id: workspaceId })
      .populate('workspace_id', 'name')
      .sort({ createdAt: -1 });

    res.json({
      members: members.map(member => ({
        id: member._id.toString(),
        user_id: member.user_id,
        role: member.role,
        invited_at: member.invited_at,
        invited_by: member.invited_by,
        joined_at: member.joined_at,
        created_at: member.createdAt
      }))
    });
  } catch (error) {
    console.error('Get workspace members error:', error);
    res.status(500).json({ error: 'Failed to get workspace members' });
  }
});

export default router; 