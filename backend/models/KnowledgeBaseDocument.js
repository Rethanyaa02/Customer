import mongoose from 'mongoose';

const knowledgeBaseDocumentSchema = new mongoose.Schema({
  workspace_id: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  file_type: {
    type: String,
    required: true
  },
  file_size: {
    type: Number,
    required: true
  },
  openai_file_id: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['processing', 'processed', 'failed'],
    default: 'processing'
  },
  url: {
    type: String,
    default: null
  },
  title: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
knowledgeBaseDocumentSchema.index({ workspace_id: 1 });
knowledgeBaseDocumentSchema.index({ openai_file_id: 1 });

const KnowledgeBaseDocument = mongoose.model('KnowledgeBaseDocument', knowledgeBaseDocumentSchema);

export default KnowledgeBaseDocument; 