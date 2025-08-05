import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Crown, Zap, BarChart3, Globe, Loader2 } from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { apiClient } from "@/integrations/api/client";
import { useToast } from "@/hooks/use-toast";

// Declare Razorpay global
declare global {
  interface Window {
    Razorpay: any;
  }
}

// Pricing plans with both INR and USD pricing
const basePricingPlans = [
  {
    id: 'explore',
    name: 'Explore',
    inr: { price: 'Rs. 2,999', amount: 2999, currency: 'INR' },
    usd: { price: '$49', amount: 4900, currency: 'USD' }, // $49 USD
    period: '/month',
    credits: 1000,
    features: [
      '1000 AI Messaging Credits',
      'Up to 100 Resolutions',
      '1 External Integration',
      'Standard Workflow Builder',
      'Standard Analytics'
    ],
    popular: false,
    icon: Zap
  },
  {
    id: 'grow',
    name: 'Grow',
    inr: { price: 'Rs. 5,999', amount: 5999, currency: 'INR' },
    usd: { price: '$99', amount: 9900, currency: 'USD' }, // $99 USD
    period: '/month',
    credits: 2500,
    features: [
      '2500 AI Messaging Credits',
      'Up to 300 Resolutions',
      '3 External Integrations',
      'Advanced Workflow Builder',
      'Standard Analytics'
    ],
    popular: true,
    icon: BarChart3
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    inr: { price: 'Rs. 9,999', amount: 9999, currency: 'INR' },
    usd: { price: '$149', amount: 14900, currency: 'USD' }, // $149 USD
    period: '/month',
    credits: 5000,
    features: [
      '5000 AI Messaging Credits',
      'Up to 1000 Resolutions',
      '5 External Integrations',
      'Advanced Workflow Builder',
      'Advanced Analytics'
    ],
    popular: false,
    icon: Crown
  }
];

export const SubscriptionPlans = () => {
  const { workspace, refreshWorkspace } = useWorkspace();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    country: string;
    isIndia: boolean;
    loading: boolean;
  }>({
    country: '',
    isIndia: false, // Default to false (USD pricing)
    loading: true
  });

  // Detect user location using MaxMind
  useEffect(() => {
    const detectLocation = async () => {
      try {
        // For now, we'll simulate location detection
        // In a real implementation, this would call the backend API
        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
        
        // Default to USD pricing for now
        setUserLocation({
          country: 'US',
          isIndia: false,
          loading: false
        });
        console.log('Location detected:', { 
          country: 'US', 
          isIndia: false,
          countryCode: 'US'
        });
      } catch (error) {
        console.error('Error detecting location:', error);
        // Fallback to USD pricing
        setUserLocation({
          country: '',
          isIndia: false,
          loading: false
        });
      }
    };

    detectLocation();
  }, []);

  // Get localized pricing plans based on user location
  const getPricingPlans = () => {
    return basePricingPlans.map(plan => {
      const pricing = userLocation.isIndia ? plan.inr : plan.usd;
      return {
        ...plan,
        price: pricing.price,
        amount: pricing.amount,
        currency: pricing.currency
      };
    });
  };

  const pricingPlans = getPricingPlans();

  const getRazorpayKey = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/razorpay/key');
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Failed to get Razorpay key');
      }
      
      return data.key_id;
    } catch (error) {
      console.error('Error getting Razorpay key:', error);
      throw new Error('Failed to get Razorpay key');
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubscribe = async (planId: string) => {
    const plan = pricingPlans.find(p => p.id === planId);
    if (!plan || !workspace) return;

    setIsLoading(true);
    try {
      // Use Razorpay for both INR and USD payments
      const res = await loadRazorpayScript();
      if (!res) {
        throw new Error('Failed to load Razorpay SDK');
      }

      const razorpayKey = await getRazorpayKey();

      // Create order with backend API
      const orderResponse = await fetch('http://localhost:5000/api/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          planId: planId,
          amount: plan.amount,
          currency: plan.currency
        }),
      });

      const orderData = await orderResponse.json();
      
      if (!orderData.success) {
        throw new Error(orderData.error || 'Failed to create order');
      }

      const orderId = orderData.order_id;
      const amount = orderData.amount;
      const currency = orderData.currency;

      // Configure Razorpay options
      const options = {
        key: razorpayKey,
        amount: amount,
        currency: currency,
        name: 'Your Company',
        description: `${plan.name} Plan Subscription`,
        order_id: orderId,
        handler: async function (response: any) {
          try {
            // Verify payment with backend API
            const verifyResponse = await fetch('http://localhost:5000/api/razorpay/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                plan_id: planId
              }),
            });

            const verifyData = await verifyResponse.json();
            
            if (!verifyData.success) {
              throw new Error(verifyData.error || 'Payment verification failed');
            }

            toast({
              title: "Payment Successful",
              description: `Successfully subscribed to ${plan.name} plan! You now have ${plan.credits} AI messaging credits.`,
            });
            
            refreshWorkspace();
          } catch (error: any) {
            console.error('Payment verification error:', error);
            toast({
              title: "Payment Verification Failed",
              description: error.message || "Please contact support.",
              variant: "destructive",
            });
          }
        },
        prefill: {
          name: 'User Name', // Placeholder
          email: 'user@example.com', // Placeholder
        },
        notes: {
          plan_id: planId,
        },
        theme: {
          color: '#3399cc'
        },
        modal: {
          ondismiss: function() {
            setIsLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error: any) {
      console.error('Error subscribing to plan:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to initiate payment. Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const getCurrentPlan = () => {
    if (!workspace?.subscription_plan) return null;
    return pricingPlans.find(plan => plan.id === workspace.subscription_plan);
  };

  const currentPlan = getCurrentPlan();

  // Show loading state while detecting location
  if (userLocation.loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Loading Pricing Plans</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Plan */}
      {currentPlan && (
        <Card>
          <CardHeader>
            <CardTitle>Current Plan</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <currentPlan.icon className="w-8 h-8 text-blue-600" />
                <div>
                  <h3 className="font-semibold text-gray-900">{currentPlan.name} Plan</h3>
                  <p className="text-sm text-gray-600">{currentPlan.price}{currentPlan.period}</p>
                </div>
              </div>
              <Badge className="bg-blue-600">Active</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pricing Plans */}
      <div>
        <h2 className="text-2xl font-bold mb-6">Choose Your Plan</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pricingPlans.map((plan) => {
            const PlanIcon = plan.icon;
            const isCurrentPlan = currentPlan?.id === plan.id;
            
            return (
              <Card key={plan.id} className={`relative ${plan.popular ? 'border-blue-500 shadow-lg' : ''}`}>
                {plan.popular && (
                  <Badge className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-blue-600">
                    Most Popular
                  </Badge>
                )}
                <CardHeader className="text-center">
                  <div className="flex justify-center mb-4">
                    <div className={`p-3 rounded-lg ${plan.popular ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                      <PlanIcon className="w-8 h-8" />
                    </div>
                  </div>
                  <CardTitle className="text-xl">{plan.name}</CardTitle>
                  <div className="text-3xl font-bold text-gray-900">
                    {plan.price}
                    <span className="text-sm font-normal text-gray-500">{plan.period}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-3">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center space-x-2">
                        <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span className="text-sm text-gray-600">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button 
                    className={`w-full ${plan.popular ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={isLoading || isCurrentPlan}
                    variant={plan.popular ? 'default' : 'outline'}
                  >
                    {isCurrentPlan ? 'Current Plan' : `Subscribe to ${plan.name}`}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Features Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Feature Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">Features</th>
                  <th className="text-center py-2">Explore</th>
                  <th className="text-center py-2">Grow</th>
                  <th className="text-center py-2">Enterprise</th>
                </tr>
              </thead>
              <tbody className="space-y-2">
                <tr className="border-b">
                  <td className="py-2">AI Messaging Credits</td>
                  <td className="text-center py-2">1,000</td>
                  <td className="text-center py-2">2,500</td>
                  <td className="text-center py-2">5,000</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2">Monthly Resolutions</td>
                  <td className="text-center py-2">100</td>
                  <td className="text-center py-2">300</td>
                  <td className="text-center py-2">1,000</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2">External Integrations</td>
                  <td className="text-center py-2">1</td>
                  <td className="text-center py-2">3</td>
                  <td className="text-center py-2">5</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2">Workflow Builder</td>
                  <td className="text-center py-2">Standard</td>
                  <td className="text-center py-2">Advanced</td>
                  <td className="text-center py-2">Advanced</td>
                </tr>
                <tr>
                  <td className="py-2">Analytics</td>
                  <td className="text-center py-2">Standard</td>
                  <td className="text-center py-2">Standard</td>
                  <td className="text-center py-2">Advanced</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};