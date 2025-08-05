import mongoose from 'mongoose';

const userThreadSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  thread_id: {
    type: String,
    required: true
  },
  contact_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Contact',
    default: null
  },
  session_id: {
    type: String,
    default: null
  },
  is_anonymous: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
userThreadSchema.index({ workspace_id: 1 });
userThreadSchema.index({ thread_id: 1 }, { unique: true });
userThreadSchema.index({ contact_id: 1 });

const UserThread = mongoose.model('UserThread', userThreadSchema);

export default UserThread; 