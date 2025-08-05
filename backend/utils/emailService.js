import nodemailer from 'nodemailer';

// Create reusable transporter object using SMTP transport
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

// Generate a random 6-digit OTP
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP email
export const sendOTPEmail = async (email, otp, isNewUser = false) => {
  try {
    const transporter = createTransporter();

    const subject = isNewUser
      ? 'Welcome to Adya - Verify Your Email'
      : 'Your Adya Login Code';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .content {
            background: #f9f9f9;
            padding: 30px;
            border-radius: 0 0 10px 10px;
          }
          .otp-code {
            background: #fff;
            border: 2px dashed #667eea;
            padding: 20px;
            text-align: center;
            font-size: 32px;
            font-weight: bold;
            color: #667eea;
            margin: 20px 0;
            border-radius: 8px;
            letter-spacing: 5px;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #666;
            font-size: 14px;
          }
          .button {
            display: inline-block;
            background: #667eea;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${isNewUser ? 'Welcome to Adya!' : 'Adya Login'}</h1>
          <p>${isNewUser ? 'Complete your registration' : 'Secure your account access'}</p>
        </div>
        
        <div class="content">
          <h2>${isNewUser ? 'Verify Your Email Address' : 'Your Login Code'}</h2>
          
          <p>${isNewUser
        ? 'Thank you for signing up with Adya! To complete your registration, please use the verification code below:'
        : 'To securely access your Adya account, please use the login code below:'}</p>
          
          <div class="otp-code">${otp}</div>
          
          <p><strong>Important:</strong></p>
          <ul>
            <li>This code will expire in 10 minutes</li>
            <li>Never share this code with anyone</li>
            <li>If you didn't request this code, please ignore this email</li>
          </ul>
          
          ${isNewUser ? `
          <p>Once verified, you'll have access to:</p>
          <ul>
            <li>AI-powered customer support</li>
            <li>Multi-channel communication</li>
            <li>Advanced analytics and insights</li>
            <li>Customizable workflows</li>
          </ul>
          ` : ''}
          
          <p>If you have any questions, please contact our support team.</p>
        </div>
        
        <div class="footer">
          <p>&copy; 2024 Adya. All rights reserved.</p>
          <p>This email was sent to ${email}</p>
        </div>
      </body>
      </html>
    `;

    const textContent = `
${isNewUser ? 'Welcome to Adya!' : 'Adya Login'}

${isNewUser
        ? 'Thank you for signing up with Adya! To complete your registration, please use the verification code below:'
        : 'To securely access your Adya account, please use the login code below:'}

Your code: ${otp}

Important:
- This code will expire in 10 minutes
- Never share this code with anyone
- If you didn't request this code, please ignore this email

${isNewUser ? `
Once verified, you'll have access to:
- AI-powered customer support
- Multi-channel communication
- Advanced analytics and insights
- Customizable workflows
` : ''}

If you have any questions, please contact our support team.

© 2024 Adya. All rights reserved.
This email was sent to ${email}
    `;

    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM}>`,
      to: email,
      subject: subject,
      text: textContent,
      html: htmlContent,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('OTP email sent successfully:', info.messageId);
    return { success: true, messageId: info.messageId };

  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw new Error('Failed to send OTP email');
  }
};

// Verify email configuration
export const verifyEmailConfig = () => {
  const requiredVars = [
    'SMTP_HOST',
    'SMTP_PORT',
    'SMTP_USER',
    'SMTP_PASS',
    'EMAIL_FROM',
    'EMAIL_FROM_NAME'
  ];

  const missingVars = requiredVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(`Missing email configuration: ${missingVars.join(', ')}`);
  }

  return true;
}; 