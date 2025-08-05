import { useState, useEffect } from "react";
import { MessageCircle, X } from "lucide-react";

interface WidgetConfig {
  position: string;
  assistant_name: string;
  profile_image_url: string;
  bubble_color: string;
  window_size: string;
  opening_message: string;
}

interface WidgetPreviewProps {
  config: WidgetConfig;
}

export const WidgetPreview = ({ config }: WidgetPreviewProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const getWindowDimensions = (size: string) => {
    switch (size) {
      case 'medium':
        return { width: '380px', height: '480px' };
      case 'large':
        return { width: '440px', height: '560px' };
      default:
        return { width: '320px', height: '400px' };
    }
  };

  const dimensions = getWindowDimensions(config.window_size);
  const isRightPosition = config.position.includes('right');

  return (
    <div className="relative h-[600px] bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 overflow-hidden">
      {/* Mockup website background */}
      <div className="absolute inset-0 p-8">
        <div className="bg-white rounded-lg shadow-sm h-full p-6">
          <div className="space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            <div className="space-y-2 pt-4">
              <div className="h-3 bg-gray-100 rounded w-full"></div>
              <div className="h-3 bg-gray-100 rounded w-4/5"></div>
              <div className="h-3 bg-gray-100 rounded w-3/5"></div>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-4 text-center">Your website content</p>
        </div>
      </div>

      {/* Chat bubble */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="absolute bottom-6 w-14 h-14 rounded-full shadow-lg transition-all duration-200 hover:scale-105 flex items-center justify-center"
          style={{
            backgroundColor: config.bubble_color,
            [isRightPosition ? 'right' : 'left']: '24px'
          }}
        >
          <MessageCircle className="h-6 w-6 text-white" />
        </button>
      )}

      {/* Chat window */}
      {isOpen && (
        <div
          className="absolute bottom-6 bg-white rounded-xl shadow-2xl flex flex-col overflow-hidden transition-all duration-200"
          style={{
            width: dimensions.width,
            height: dimensions.height,
            [isRightPosition ? 'right' : 'left']: '24px'
          }}
        >
          {/* Header */}
          <div className="bg-gray-50 p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div 
                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                style={{ 
                  backgroundColor: config.bubble_color,
                  backgroundImage: config.profile_image_url ? `url(${config.profile_image_url})` : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                {!config.profile_image_url && 'AI'}
              </div>
              <span className="text-sm font-medium text-gray-900">{config.assistant_name}</span>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-gray-600 p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 space-y-3 overflow-y-auto">
            <div className="flex items-start gap-2">
              <div 
                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                style={{ 
                  backgroundColor: config.bubble_color,
                  backgroundImage: config.profile_image_url ? `url(${config.profile_image_url})` : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                {!config.profile_image_url && 'AI'}
              </div>
              <div className="bg-gray-100 rounded-lg px-3 py-2 max-w-[240px]">
                <p className="text-sm text-gray-800">{config.opening_message}</p>
                <p className="text-xs text-gray-500 mt-1">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>
          </div>

          {/* Input */}
          <div className="p-4 border-t border-gray-200 flex gap-2">
            <input
              type="text"
              placeholder="Type your message..."
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              disabled
            />
            <button 
              className="px-4 py-2 rounded-lg text-white text-sm font-medium"
              style={{ backgroundColor: config.bubble_color }}
              disabled
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
};