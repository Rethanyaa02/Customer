import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  owner_id: {
    type: String,
    required: true
  },
  workspace_id: {
    type: String,
    required: true,
    unique: true
  },
  ai_agent_config: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  assistant_id: {
    type: String,
    default: null
  },
  vector_store_id: {
    type: String,
    default: null
  },
  credits: {
    type: Number,
    default: 0
  },
  subscription_plan: {
    type: String,
    default: null
  },
  subscription_end: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
workspaceSchema.index({ owner_id: 1 });

const Workspace = mongoose.model('Workspace', workspaceSchema);

export default Workspace; 