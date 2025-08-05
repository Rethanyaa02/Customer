import mongoose from 'mongoose';

const emailConfigSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  sender_name: {
    type: String,
    default: ''
  },
  sender_email: {
    type: String,
    required: true
  },
  username: {
    type: String,
    default: ''
  },
  password: {
    type: String,
    default: ''
  },
  smtp_host: {
    type: String,
    required: true
  },
  smtp_port: {
    type: Number,
    default: 587
  },
  smtp_secure: {
    type: Boolean,
    default: false
  },
  imap_host: {
    type: String,
    required: true
  },
  imap_port: {
    type: Number,
    default: 993
  },
  imap_secure: {
    type: Boolean,
    default: true
  },
  auto_reply_enabled: {
    type: Boolean,
    default: false
  },
  auto_reply_delay_minutes: {
    type: Number,
    default: 60
  },
  auto_close_enabled: {
    type: Boolean,
    default: false
  },
  auto_close_duration: {
    type: Number,
    default: 1440 // 24 hours in minutes
  },
  is_verified: {
    type: Boolean,
    default: false
  },
  domain_status: {
    type: String,
    enum: ['pending', 'verified', 'failed'],
    default: 'pending'
  },
  sender_verified: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
emailConfigSchema.index({ workspace_id: 1 }, { unique: true });

const EmailConfig = mongoose.model('EmailConfig', emailConfigSchema);

export default EmailConfig; 