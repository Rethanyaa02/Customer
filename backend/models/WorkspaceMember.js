import mongoose from 'mongoose';

const workspaceMemberSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  user_id: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'agent', 'viewer'],
    default: 'agent'
  },
  invited_at: {
    type: Date,
    default: Date.now
  },
  invited_by: {
    type: String,
    default: null
  },
  joined_at: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
workspaceMemberSchema.index({ workspace_id: 1, user_id: 1 }, { unique: true });
workspaceMemberSchema.index({ user_id: 1 });

const WorkspaceMember = mongoose.model('WorkspaceMember', workspaceMemberSchema);

export default WorkspaceMember; 