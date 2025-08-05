import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiClient } from '@/integrations/api/client';
import { ArrowRight, Triangle } from 'lucide-react';

type AuthStep = 'email' | 'verification' | 'signup-details';

interface UserData {
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  companyName: string;
}

interface AuthFormProps {
  isLaunchOffer?: boolean;
}

export function AuthForm({ isLaunchOffer = false }: AuthFormProps) {
  const [step, setStep] = useState<AuthStep>('email');
  const [email, setEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [userData, setUserData] = useState<UserData>({
    email: '',
    firstName: '',
    lastName: '',
    phoneNumber: '',
    companyName: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [userExists, setUserExists] = useState(false);
  const [isInvitedUser, setIsInvitedUser] = useState(false);
  const [invitationData, setInvitationData] = useState<any>(null);

  // Check for invitation data on component mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const invitedToWorkspace = urlParams.get('invited_to_workspace');
    const invitationRole = urlParams.get('invitation_role');
    const workspaceName = urlParams.get('workspace_name');
    
    if (invitedToWorkspace && invitationRole) {
      setIsInvitedUser(true);
      setInvitationData({
        invited_to_workspace: invitedToWorkspace,
        invitation_role: invitationRole,
        workspace_name: workspaceName
      });
    }
  }, []);

  const checkUserExists = async (email: string) => {
    try {
      const response = await apiClient.sendOtp(email);
      return !response.isNewUser;
    } catch {
      return false;
    }
  };

  const sendVerificationCode = async (email: string, isNewUser = false, additionalData?: any) => {
    try {
      const response = await apiClient.sendOtp(email);
      
      if (response.isNewUser !== isNewUser) {
        setError('User status mismatch');
        return false;
      }
      
      setMessage(isNewUser ? 'Verification code sent! Check your email to complete registration.' : 'Verification code sent! Check your email to sign in.');
      return true;
    } catch (error: any) {
      setError(error.message);
      return false;
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    const exists = await checkUserExists(email);
    setUserExists(!!exists);

    if (exists) {
      // Existing user - send verification code
      const success = await sendVerificationCode(email, false);
      if (success) {
        setStep('verification');
      }
    } else {
      // New user - go to signup details
      setUserData(prev => ({ ...prev, email }));
      setStep('signup-details');
    }
    
    setLoading(false);
  };

  const handleSignupDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    // Send verification code with user metadata for new user
    const metadata = {
      full_name: `${userData.firstName} ${userData.lastName}`,
      company: userData.companyName,
      phone: userData.phoneNumber,
      launch_offer: isLaunchOffer && !isInvitedUser, // Don't apply launch offer for invited users
      ...(isInvitedUser && invitationData ? invitationData : {})
    };
    
    const success = await sendVerificationCode(userData.email, true, metadata);
    if (success) {
      setStep('verification');
    }
    
    setLoading(false);
  };

  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const emailToUse = userExists ? email : userData.email;
      const userDataToSend = userExists ? undefined : {
        full_name: `${userData.firstName} ${userData.lastName}`,
        company: userData.companyName,
        phone: userData.phoneNumber,
        launch_offer: isLaunchOffer && !isInvitedUser,
        ...(isInvitedUser && invitationData ? invitationData : {})
      };

      const { token, user } = await apiClient.verifyOtp(emailToUse, verificationCode, userDataToSend);
      
      // Redirect or update UI as needed
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message);
    }
    
    setLoading(false);
  };

  const handleBackToEmail = () => {
    setStep('email');
    setEmail('');
    setUserData({
      email: '',
      firstName: '',
      lastName: '',
      phoneNumber: '',
      companyName: ''
    });
    setError('');
    setMessage('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-blue-400 via-purple-500 to-yellow-400 flex">
      {/* Left side - Testimonial */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center p-12">
        <div className="max-w-md text-white">
          <div className="mb-8">
            <span className="text-sm font-medium opacity-80 tracking-wider">TRUSTED BY TEAMS</span>
          </div>
          <blockquote className="text-xl leading-relaxed mb-8">
            "Adya brings the best of AI technology and research, empowering enterprises to scale without vendor lock-in, while retaining sovereignty over their AI."
          </blockquote>
          <div>
            <div className="font-medium">Shayak Mazumder</div>
            <div className="text-sm opacity-80">Founder, Adya</div>
          </div>
        </div>
      </div>

      {/* Right side - Auth form */}
      <div className="w-full lg:w-1/2 bg-white flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="flex items-center justify-center mb-8">
            <img 
              src="/lovable-uploads/a9b363c8-25de-47e4-a255-8d6d710f182c.png" 
              alt="Adya Logo" 
              className="h-12 w-auto"
            />
          </div>

          {/* Email Step */}
          {step === 'email' && (
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-2xl font-semibold text-gray-900 mb-2">Welcome to Adya</h1>
                <p className="text-gray-600">Enter your email to sign up or sign in to your account</p>
                {isLaunchOffer && (
                  <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h3 className="font-semibold text-blue-900 mb-2">🚀 Limited Launch Offer!</h3>
                    <p className="text-sm text-blue-800">
                      New users get the Explore plan FREE for 1 month (1000 AI credits included)
                    </p>
                  </div>
                )}
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <Input
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-12 px-4 text-base"
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  disabled={loading}
                >
                  {loading ? 'Checking...' : 'Continue'}
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </form>

             {/*<div className="text-center text-sm text-gray-600">
                Don't have an account? <span className="text-blue-600 font-medium">Sign up</span>
              </div>*/}

              <div className="flex items-center justify-center space-x-6 text-xs text-gray-500">
                <a href="https://vanij.adya.ai/terms" className="flex items-center hover:text-gray-700">
                  <span className="mr-1">📄</span>
                  Terms of Service
                </a>
                <a href="https://vanij.adya.ai/privacy" className="flex items-center hover:text-gray-700">
                  <span className="mr-1">🔒</span>
                  Privacy Policy
                </a>
              </div>
            </div>
          )}

          {/* Signup Details Step */}
          {step === 'signup-details' && (
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-2xl font-semibold text-gray-900 mb-2">Create your account</h1>
                <p className="text-gray-600">We need a few more details to set up your account</p>
              </div>

              <form onSubmit={handleSignupDetailsSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Input
                      type="text"
                      placeholder="First name"
                      value={userData.firstName}
                      onChange={(e) => setUserData(prev => ({ ...prev, firstName: e.target.value }))}
                      required
                      className="h-12 px-4"
                    />
                  </div>
                  <div>
                    <Input
                      type="text"
                      placeholder="Last name"
                      value={userData.lastName}
                      onChange={(e) => setUserData(prev => ({ ...prev, lastName: e.target.value }))}
                      required
                      className="h-12 px-4"
                    />
                  </div>
                </div>

                <div>
                  <Input
                    type="tel"
                    placeholder="Phone number"
                    value={userData.phoneNumber}
                    onChange={(e) => setUserData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                    required
                    className="h-12 px-4"
                  />
                </div>

                <div>
                  <Input
                    type="text"
                    placeholder="Company name"
                    value={userData.companyName}
                    onChange={(e) => setUserData(prev => ({ ...prev, companyName: e.target.value }))}
                    required
                    className="h-12 px-4"
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  disabled={loading}
                >
                  {loading ? 'Creating account...' : 'Continue'}
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </form>

              <button
                onClick={handleBackToEmail}
                className="w-full text-center text-sm text-gray-600 hover:text-gray-800"
              >
                ← Back to email
              </button>
            </div>
          )}

          {/* Verification Step */}
          {step === 'verification' && (
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-2xl font-semibold text-gray-900 mb-2">
                  {userExists ? 'Sign in to your account' : 'Verify your email'}
                </h1>
                <p className="text-gray-600">
                  Enter the verification code sent to {userExists ? email : userData.email}
                </p>
              </div>

              <form onSubmit={handleVerificationSubmit} className="space-y-4">
                <div>
                  <Input
                    type="text"
                    placeholder="Enter verification code"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    required
                    className="h-12 px-4 text-center text-lg tracking-widest"
                    maxLength={6}
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  disabled={loading}
                >
                  {loading ? 'Verifying...' : userExists ? 'Sign In' : 'Create Account'}
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </form>

              <button
                onClick={handleBackToEmail}
                className="w-full text-center text-sm text-gray-600 hover:text-gray-800"
              >
                ← Back to email
              </button>
            </div>
          )}

          {/* Error/Success Messages */}
          {error && (
            <Alert className="mt-4 border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">{error}</AlertDescription>
            </Alert>
          )}
          
          {message && (
            <Alert className="mt-4 border-green-200 bg-green-50">
              <AlertDescription className="text-green-800">{message}</AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </div>
  );
}
