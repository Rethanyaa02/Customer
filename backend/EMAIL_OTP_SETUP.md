# Email OTP Setup Guide

This guide explains how to configure the email OTP system for user authentication.

## Overview

The system now sends actual OTP codes via email instead of using a dummy OTP. Users will receive a professionally formatted email with a 6-digit verification code that expires after 10 minutes.

## Email Configuration

### 1. Update Environment Variables

Edit your `backend/config.env` file and update the email configuration:

```env
# Email Configuration for OTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=your-email@gmail.com
EMAIL_FROM_NAME=Adya Support
```

### 2. Gmail Setup (Recommended)

If using Gmail, follow these steps:

1. **Enable 2-Factor Authentication** on your Google account
2. **Generate an App Password**:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a new app password for "Mail"
   - Use this password in `SMTP_PASS`

### 3. Other Email Providers

For other providers, update the configuration accordingly:

#### Outlook/Hotmail:
```env
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
```

#### Yahoo:
```env
SMTP_HOST=smtp.mail.yahoo.com
SMTP_PORT=587
SMTP_SECURE=false
```

#### Custom SMTP:
```env
SMTP_HOST=your-smtp-server.com
SMTP_PORT=587
SMTP_SECURE=false
```

## Features

### Security Features
- **OTP Expiration**: Codes expire after 10 minutes
- **Attempt Limiting**: Maximum 3 attempts per OTP
- **Automatic Cleanup**: Expired OTPs are automatically deleted
- **Brute Force Protection**: Failed attempts are tracked

### Email Features
- **Professional Design**: Beautiful HTML email template
- **Responsive**: Works on mobile and desktop
- **Dual Format**: Both HTML and plain text versions
- **Customized Content**: Different messages for new vs existing users

### Development Features
- **Debug Mode**: In development, OTP is returned in API response
- **Error Handling**: Comprehensive error handling and logging
- **Configuration Validation**: Checks for required environment variables

## API Endpoints

### Send OTP
```http
POST /api/auth/send-otp
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "message": "OTP sent successfully",
  "isNewUser": true,
  "otp": "123456" // Only in development mode
}
```

### Verify OTP
```http
POST /api/auth/verify-otp
Content-Type: application/json

{
  "email": "user@example.com",
  "otp": "123456",
  "userData": {
    "firstName": "John",
    "lastName": "Doe",
    "company": "Example Corp"
  }
}
```

## Testing

### Development Mode
In development mode (`NODE_ENV=development`), the OTP is included in the API response for easy testing.

### Production Mode
In production, OTPs are only sent via email and not returned in API responses.

## Troubleshooting

### Common Issues

1. **"Email service not configured"**
   - Check that all email environment variables are set
   - Verify SMTP credentials are correct

2. **"Failed to send OTP email"**
   - Check SMTP server settings
   - Verify app password (for Gmail)
   - Check firewall/network restrictions

3. **"Invalid or expired OTP"**
   - OTP expires after 10 minutes
   - Maximum 3 attempts allowed
   - Request a new OTP if needed

### Debug Steps

1. Check server logs for detailed error messages
2. Verify email configuration with `verifyEmailConfig()`
3. Test SMTP connection manually
4. Check email spam folder

## Security Considerations

- Use environment variables for sensitive data
- Enable 2FA on email accounts
- Use app passwords instead of regular passwords
- Regularly rotate app passwords
- Monitor for suspicious activity

## Database Schema

The OTP system uses a new `OTP` collection with the following structure:

```javascript
{
  email: String,
  otp: String,
  isNewUser: Boolean,
  expiresAt: Date,
  attempts: Number,
  maxAttempts: Number,
  createdAt: Date
}
```

OTPs are automatically deleted when they expire or after successful verification. 