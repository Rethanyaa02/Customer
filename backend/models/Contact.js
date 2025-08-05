import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    default: null
  },
  phone: {
    type: String,
    default: null
  },
  avatar_url: {
    type: String,
    default: null
  },
  external_id: {
    type: String,
    default: null
  },
  status: {
    type: String,
    default: 'active'
  },
  tags: [{
    type: String
  }],
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes
contactSchema.index({ workspace_id: 1 });
contactSchema.index({ workspace_id: 1, email: 1 });
contactSchema.index({ workspace_id: 1, phone: 1 });

const Contact = mongoose.model('Contact', contactSchema);

export default Contact; 