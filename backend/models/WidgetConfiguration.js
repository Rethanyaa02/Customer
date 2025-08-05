import mongoose from 'mongoose';

const widgetConfigurationSchema = new mongoose.Schema({
  workspace_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true,
    unique: true
  },
  assistant_name: {
    type: String,
    default: 'AI Assistant'
  },
  opening_message: {
    type: String,
    default: 'Hello! How can I help you today?'
  },
  bubble_color: {
    type: String,
    default: '#3B82F6'
  },
  position: {
    type: String,
    enum: ['bottom-right', 'bottom-left', 'top-right', 'top-left'],
    default: 'bottom-right'
  },
  window_size: {
    type: String,
    enum: ['small', 'medium', 'large'],
    default: 'medium'
  },
  profile_image_url: {
    type: String,
    default: null
  },
  require_user_identification: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes
widgetConfigurationSchema.index({ workspace_id: 1 }, { unique: true });

const WidgetConfiguration = mongoose.model('WidgetConfiguration', widgetConfigurationSchema);

export default WidgetConfiguration; 