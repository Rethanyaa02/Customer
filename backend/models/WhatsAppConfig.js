import mongoose from 'mongoose';

const whatsappConfigSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  phone_number_id: {
    type: String,
    required: true
  },
  access_token: {
    type: String,
    required: true
  },
  webhook_verify_token: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['disconnected', 'connected', 'active'],
    default: 'disconnected'
  },
  is_verified: {
    type: Boolean,
    default: false
  },
  phone_number: {
    type: String,
    default: ''
  },
  business_name: {
    type: String,
    default: ''
  },
  webhook_url: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Indexes
whatsappConfigSchema.index({ workspace_id: 1 }, { unique: true });
whatsappConfigSchema.index({ phone_number_id: 1 }, { unique: true });
whatsappConfigSchema.index({ webhook_verify_token: 1 });

const WhatsAppConfig = mongoose.model('WhatsAppConfig', whatsappConfigSchema);

export default WhatsAppConfig; 