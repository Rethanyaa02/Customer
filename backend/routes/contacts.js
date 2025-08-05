import express from 'express';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './auth.js';
import Contact from '../models/Contact.js';
import WorkspaceMember from '../models/WorkspaceMember.js';

const router = express.Router();

// Get all contacts for a workspace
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

    const contacts = await Contact.find({ workspace_id: workspaceId })
      .sort({ createdAt: -1 });

    res.json({
      contacts: contacts.map(contact => ({
        id: contact._id.toString(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        avatar_url: contact.avatar_url,
        external_id: contact.external_id,
        status: contact.status,
        tags: contact.tags,
        metadata: contact.metadata,
        created_at: contact.createdAt,
        updated_at: contact.updatedAt
      }))
    });
  } catch (error) {
    console.error('Get contacts error:', error);
    res.status(500).json({ error: 'Failed to get contacts' });
  }
});

// Create a new contact
router.post('/:workspaceId', [
  authenticateToken,
  body('name').trim().isLength({ min: 1, max: 100 }),
  body('email').optional().isEmail(),
  body('phone').optional().isMobilePhone()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId } = req.params;
    const { name, email, phone, avatar_url, external_id, tags, metadata } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const contact = new Contact({
      workspace_id: workspaceId,
      name,
      email,
      phone,
      avatar_url,
      external_id,
      tags,
      metadata
    });

    await contact.save();

    res.status(201).json({
      contact: {
        id: contact._id.toString(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        avatar_url: contact.avatar_url,
        external_id: contact.external_id,
        status: contact.status,
        tags: contact.tags,
        metadata: contact.metadata,
        created_at: contact.createdAt,
        updated_at: contact.updatedAt
      }
    });
  } catch (error) {
    console.error('Create contact error:', error);
    res.status(500).json({ error: 'Failed to create contact' });
  }
});

// Update a contact
router.put('/:workspaceId/:contactId', [
  authenticateToken,
  body('name').optional().trim().isLength({ min: 1, max: 100 }),
  body('email').optional().isEmail(),
  body('phone').optional().isMobilePhone()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { workspaceId, contactId } = req.params;
    const { name, email, phone, avatar_url, external_id, status, tags, metadata } = req.body;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const contact = await Contact.findOne({
      _id: contactId,
      workspace_id: workspaceId
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    // Update fields
    if (name) contact.name = name;
    if (email !== undefined) contact.email = email;
    if (phone !== undefined) contact.phone = phone;
    if (avatar_url !== undefined) contact.avatar_url = avatar_url;
    if (external_id !== undefined) contact.external_id = external_id;
    if (status) contact.status = status;
    if (tags) contact.tags = tags;
    if (metadata) contact.metadata = metadata;

    await contact.save();

    res.json({
      contact: {
        id: contact._id.toString(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        avatar_url: contact.avatar_url,
        external_id: contact.external_id,
        status: contact.status,
        tags: contact.tags,
        metadata: contact.metadata,
        created_at: contact.createdAt,
        updated_at: contact.updatedAt
      }
    });
  } catch (error) {
    console.error('Update contact error:', error);
    res.status(500).json({ error: 'Failed to update contact' });
  }
});

// Import contacts from CSV
router.post('/:workspaceId/import', authenticateToken, async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { csvData } = req.body;

    if (!csvData || !csvData.trim()) {
      return res.status(400).json({ error: 'CSV data is required' });
    }

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Parse CSV data
    const lines = csvData.trim().split('\n');
    const contacts = [];
    let importedCount = 0;
    let skippedCount = 0;

    for (const line of lines) {
      if (!line.trim()) continue;
      
      const parts = line.split(',').map(part => part.trim());
      if (parts.length < 1) continue;

      const name = parts[0];
      const email = parts[1] || null;
      const phone = parts[2] || null;

      if (!name) {
        skippedCount++;
        continue;
      }

      // Check if contact already exists (by email if provided)
      if (email) {
        const existingContact = await Contact.findOne({
          workspace_id: workspaceId,
          email: email
        });
        if (existingContact) {
          skippedCount++;
          continue;
        }
      }

      const contact = new Contact({
        workspace_id: workspaceId,
        name,
        email,
        phone,
        status: 'pending'
      });

      await contact.save();
      contacts.push(contact);
      importedCount++;
    }

    res.json({
      success: true,
      message: `Successfully imported ${importedCount} contacts${skippedCount > 0 ? `, skipped ${skippedCount} duplicates` : ''}`,
      imported: importedCount,
      skipped: skippedCount,
      contacts: contacts.map(contact => ({
        id: contact._id.toString(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        avatar_url: contact.avatar_url,
        external_id: contact.external_id,
        status: contact.status,
        tags: contact.tags,
        metadata: contact.metadata,
        created_at: contact.createdAt,
        updated_at: contact.updatedAt
      }))
    });
  } catch (error) {
    console.error('Import contacts error:', error);
    res.status(500).json({ error: 'Failed to import contacts' });
  }
});

// Delete a contact
router.delete('/:workspaceId/:contactId', authenticateToken, async (req, res) => {
  try {
    const { workspaceId, contactId } = req.params;

    // Check if user is a member of this workspace
    const membership = await WorkspaceMember.findOne({
      workspace_id: workspaceId,
      user_id: req.user.userId
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const contact = await Contact.findOneAndDelete({
      _id: contactId,
      workspace_id: workspaceId
    });

    if (!contact) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    res.json({ message: 'Contact deleted successfully' });
  } catch (error) {
    console.error('Delete contact error:', error);
    res.status(500).json({ error: 'Failed to delete contact' });
  }
});

export default router; 