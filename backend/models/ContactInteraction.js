import mongoose from 'mongoose';

const contactInteractionSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  contact_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Contact',
    default: null
  },
  thread_id: {
    type: String,
    default: null
  },
  interaction_type: {
    type: String,
    required: true,
    enum: ['email', 'chat', 'whatsapp', 'phone']
  },
  subject: {
    type: String,
    default: null
  },
  content: {
    type: String,
    required: true
  },
  status: {
    type: String,
    default: 'pending',
    enum: ['pending', 'in_progress', 'completed', 'closed']
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes
contactInteractionSchema.index({ workspace_id: 1 });
contactInteractionSchema.index({ contact_id: 1 });
contactInteractionSchema.index({ thread_id: 1 });
contactInteractionSchema.index({ created_at: -1 });

const ContactInteraction = mongoose.model('ContactInteraction', contactInteractionSchema);

export default ContactInteraction; 