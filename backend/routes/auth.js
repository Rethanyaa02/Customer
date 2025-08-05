import express from 'express';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import OTP from '../models/OTP.js';
import { generateOTP, sendOTPEmail, verifyEmailConfig } from '../utils/emailService.js';

const router = express.Router();

// Middleware to verify JWT token
export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Send OTP via email
router.post('/send-otp', [
  body('email').isEmail().normalizeEmail(),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;

    // Verify email configuration
    try {
      verifyEmailConfig();
    } catch (configError) {
      console.error('Email configuration error:', configError.message);
      return res.status(500).json({
        error: 'Email service not configured. Please contact support.'
      });
    }

    // Check if user exists
    let user = await User.findOne({ email });
    const isNewUser = !user;

    // Generate OTP
    const otp = generateOTP();

    // Delete any existing OTPs for this email
    await OTP.deleteOTPsForEmail(email);

    // Create new OTP record
    await OTP.createOTP(email, otp, isNewUser);

    // Send OTP email
    try {
      await sendOTPEmail(email, otp, isNewUser);

      console.log(`OTP sent to ${isNewUser ? 'new' : 'existing'} user: ${email}`);

      res.json({
        message: 'OTP sent successfully',
        isNewUser,
        // In development, include OTP for testing
        otp: process.env.NODE_ENV === 'development' ? otp : undefined
      });

    } catch (emailError) {
      console.error('Email sending error:', emailError);

      // Clean up the OTP record if email failed
      await OTP.deleteOTPsForEmail(email);

      res.status(500).json({
        error: 'Failed to send OTP email. Please try again.'
      });
    }

  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Verify OTP and authenticate user
router.post('/verify-otp', [
  body('email').isEmail().normalizeEmail(),
  body('otp').isLength({ min: 6, max: 6 }),
  body('userData').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, otp, userData } = req.body;

    // Find and validate OTP
    const otpRecord = await OTP.findValidOTP(email, otp);

    if (!otpRecord) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    // Increment attempts to prevent brute force
    await otpRecord.incrementAttempts();

    // Find or create user
    let user = await User.findOne({ email });

    if (!user) {
      // Create new user
      if (!userData) {
        return res.status(400).json({ error: 'User data required for new users' });
      }

      user = new User({
        email,
        full_name: userData.full_name || `${userData.firstName} ${userData.lastName}`,
        phone: userData.phone,
        company: userData.company,
        launch_offer: userData.launch_offer || false,
        is_verified: true
      });

      await user.save();

      // Create default workspace for new user
      const workspace = new Workspace({
        name: userData.company || 'My Workspace',
        owner_id: user._id.toString(),
        workspace_id: `workspace_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        credits: userData.launch_offer ? 1000 : 100, // Give all new users at least 100 credits
        subscription_plan: userData.launch_offer ? 'explore' : null,
        subscription_end: userData.launch_offer ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null
      });

      await workspace.save();

      // Add user as admin member of the workspace
      const workspaceMember = new WorkspaceMember({
        workspace_id: workspace._id,
        user_id: user._id.toString(),
        role: 'admin',
        joined_at: new Date()
      });

      await workspaceMember.save();
    } else {
      // Update existing user's last login
      user.last_login = new Date();
      user.is_verified = true;
      await user.save();
    }

    // Delete the used OTP
    await OTP.deleteOTPsForEmail(email);

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        fullName: user.full_name
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        phone: user.phone,
        company: user.company
      }
    });

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      user: {
        id: user._id.toString(),
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        phone: user.phone,
        company: user.company
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { full_name } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user fields
    if (full_name !== undefined) user.full_name = full_name;

    await user.save();

    res.json({
      user: {
        id: user._id.toString(),
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        phone: user.phone,
        company: user.company
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Sign out (client-side token removal)
router.post('/signout', (req, res) => {
  res.json({ message: 'Signed out successfully' });
});

export default router; 