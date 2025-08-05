import express from 'express';
import dotenv from 'dotenv';

dotenv.config({ path: './config.env' });

const router = express.Router();

// Get Razorpay key
router.get('/key', (req, res) => {
  try {
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    
    if (!razorpayKeyId) {
      return res.status(500).json({ error: 'Razorpay key not configured' });
    }

    res.json({ 
      success: true, 
      key_id: razorpayKeyId
    });
  } catch (error) {
    console.error('Error getting Razorpay key:', error);
    res.status(500).json({ error: 'Failed to get Razorpay key' });
  }
});

// Create Razorpay order
router.post('/create-order', async (req, res) => {
  try {
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
    const razorpayMode = process.env.RAZORPAY_MODE;

    if (!razorpayKeyId || !razorpayKeySecret) {
      return res.status(500).json({ error: 'Razorpay credentials not configured' });
    }

    const { planId, amount, currency = 'INR' } = req.body;

    if (!amount || !planId) {
      return res.status(400).json({ error: 'Amount and planId are required' });
    }

    // Create order with Razorpay
    const orderData = {
      amount: amount * 100, // Convert to smallest currency unit (paise)
      currency,
      receipt: `receipt_${Date.now()}`,
      notes: {
        plan_id: planId,
        created_at: new Date().toISOString()
      }
    };

    // Note: callback_url is not supported in Razorpay order creation
    // We'll handle callbacks through the webhook endpoint instead

    console.log('Creating Razorpay order with data:', orderData);
    console.log('Using credentials - Key ID:', razorpayKeyId ? '***' + razorpayKeyId.slice(-4) : 'NOT SET');
    console.log('Using credentials - Key Secret:', razorpayKeySecret ? '***' + razorpayKeySecret.slice(-4) : 'NOT SET');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${razorpayKeyId}:${razorpayKeySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderData),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Razorpay API error:', errorData);
      console.error('Response status:', response.status);
      console.error('Response headers:', response.headers);
      return res.status(500).json({ 
        error: 'Failed to create Razorpay order',
        details: errorData,
        status: response.status
      });
    }

    const order = await response.json();

    res.json({ 
      success: true, 
      order_id: order.id,
      amount: order.amount,
      currency: order.currency
    });

  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Verify Razorpay payment
router.post('/verify-payment', async (req, res) => {
  try {
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!razorpayKeySecret) {
      return res.status(500).json({ error: 'Razorpay secret not configured' });
    }

    const { 
      razorpay_payment_id, 
      razorpay_order_id, 
      razorpay_signature,
      plan_id 
    } = req.body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Payment verification data is required' });
    }

    // Verify signature
    const crypto = await import('crypto');
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto.createHmac('sha256', razorpayKeySecret)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed' });
    }

    // Payment is verified, you can now update user credits/subscription
    // This is where you would typically update your database

    res.json({ 
      success: true, 
      message: 'Payment verified successfully',
      plan_id
    });

  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// Razorpay webhook/callback handler
router.post('/webhook', async (req, res) => {
  try {
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
    
    if (!razorpayKeySecret) {
      return res.status(500).json({ error: 'Razorpay secret not configured' });
    }

    const { 
      razorpay_payment_id, 
      razorpay_order_id, 
      razorpay_signature,
      plan_id 
    } = req.body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Payment verification data is required' });
    }

    // Verify signature
    const crypto = await import('crypto');
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto.createHmac('sha256', razorpayKeySecret)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed' });
    }

    // Payment is verified, update user credits/subscription
    // This is where you would typically update your database
    console.log('Payment verified via webhook:', {
      payment_id: razorpay_payment_id,
      order_id: razorpay_order_id,
      plan_id: plan_id
    });

    res.json({ 
      success: true, 
      message: 'Payment verified successfully via webhook',
      plan_id
    });

  } catch (error) {
    console.error('Error processing webhook:', error);
    res.status(500).json({ error: 'Failed to process webhook' });
  }
});

export default router; 