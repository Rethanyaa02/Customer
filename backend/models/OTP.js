import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    index: true
  },
  otp: {
    type: String,
    required: true
  },
  isNewUser: {
    type: Boolean,
    default: false
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 } // Automatically delete expired documents
  },
  attempts: {
    type: Number,
    default: 0
  },
  maxAttempts: {
    type: Number,
    default: 3
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Create compound index for email and expiresAt
otpSchema.index({ email: 1, expiresAt: 1 });

// Method to check if OTP is valid
otpSchema.methods.isValid = function() {
  return this.attempts < this.maxAttempts && new Date() < this.expiresAt;
};

// Method to increment attempts
otpSchema.methods.incrementAttempts = function() {
  this.attempts += 1;
  return this.save();
};

// Static method to create OTP with expiration
otpSchema.statics.createOTP = function(email, otp, isNewUser = false) {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now
  
  return this.create({
    email,
    otp,
    isNewUser,
    expiresAt
  });
};

// Static method to find valid OTP
otpSchema.statics.findValidOTP = function(email, otp) {
  return this.findOne({
    email,
    otp,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: 3 }
  });
};

// Static method to delete OTPs for an email
otpSchema.statics.deleteOTPsForEmail = function(email) {
  return this.deleteMany({ email });
};

const OTP = mongoose.model('OTP', otpSchema);

export default OTP; 