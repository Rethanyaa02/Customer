(function () {
  'use strict';

  // Check if widget is already loaded
  if (window.ChatWidgetLoaded) return;
  window.ChatWidgetLoaded = true;

  // Get configuration
  const config = window.ChatWidget || {};
  const workspaceId = config.workspaceId;
  const position = config.position || 'bottom-right';
  const firstName = config.firstName;
  const lastName = config.lastName;
  const email = config.email;

  if (!workspaceId) {
    console.error('ChatWidget: workspaceId is required');
    return;
  }

  // Supabase client configuration
  const SUPABASE_URL = 'https://fheomnbinyecepcaignb.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZW9tbmJpbnllY2VwY2FpZ25iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE4NzgwMjYsImV4cCI6MjA2NzQ1NDAyNn0.LE-pcKRY6JAIj1mL3jFjvf4NftdEMHbddrKvrgR0ynw';

  // Widget state
  let isOpen = false;
  let messages = [];
  let threadId = null;
  let isLoading = false;
  let widgetConfig = null;
  let websocket = null;
  let userContactForm = null;
  let pendingUserDetails = null;

  // Fetch widget configuration
  async function fetchWidgetConfig() {
    console.log('ChatWidget: Fetching config for workspace:', workspaceId);
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/get-widget-config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
        },
        body: JSON.stringify({
          workspace_id: workspaceId
        })
      });

      console.log('ChatWidget: Config fetch response status:', response.status);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      widgetConfig = data.config;
      console.log('ChatWidget: Config loaded successfully:', widgetConfig);
    } catch (error) {
      console.error('ChatWidget: Error fetching config:', error);
      // Use defaults if config fetch fails
      widgetConfig = {
        position: 'bottom-right',
        assistant_name: 'Support Assistant',
        profile_image_url: null,
        bubble_color: '#2563eb',
        window_size: 'small',
        opening_message: "Hello! I'm here to help. How can I assist you today?"
      };
      console.log('ChatWidget: Using default config:', widgetConfig);
    }
  }

  // Get window dimensions based on size
  function getWindowDimensions(size) {
    switch (size) {
      case 'medium':
        return { width: '380px', height: '480px' };
      case 'large':
        return { width: '440px', height: '560px' };
      default:
        return { width: '320px', height: '400px' };
    }
  }

  // Create CSS styles with dynamic configuration
  function createStyles() {
    const position = widgetConfig?.position || 'bottom-right';
    const bubbleColor = widgetConfig?.bubble_color || '#2563eb';
    const dimensions = getWindowDimensions(widgetConfig?.window_size || 'small');

    const styles = `
      .chat-widget-bubble {
        position: fixed;
        ${position.includes('right') ? 'right: 24px;' : 'left: 24px;'}
        bottom: 24px;
        width: 56px;
        height: 56px;
        background: ${bubbleColor};
        border-radius: 50%;
        cursor: pointer;
        z-index: 999999;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
        border: none;
      }
      
      .chat-widget-bubble:hover {
        background: ${adjustColor(bubbleColor, -20)};
        transform: scale(1.05);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
      }
      
      .chat-widget-bubble svg {
        width: 24px;
        height: 24px;
        color: white;
      }
      
      .chat-widget-window {
        position: fixed;
        ${position.includes('right') ? 'right: 24px;' : 'left: 24px;'}
        bottom: 24px;
        width: ${dimensions.width};
        height: ${dimensions.height};
        background: white;
        border-radius: 12px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        z-index: 999999;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transform: scale(0.8) translateY(20px);
        opacity: 0;
        transition: all 0.2s ease;
      }
      
      .chat-widget-window.open {
        transform: scale(1) translateY(0);
        opacity: 1;
      }
      
      .chat-widget-header {
        background: #f8fafc;
        padding: 16px;
        border-bottom: 1px solid #e2e8f0;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      
      .chat-widget-header-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 600;
        color: #1e293b;
      }
      
      .chat-widget-avatar {
        width: 24px;
        height: 24px;
        background: ${bubbleColor};
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 10px;
        font-weight: bold;
        background-size: cover;
        background-position: center;
      }
      
      .chat-widget-close {
        background: none;
        border: none;
        cursor: pointer;
        padding: 4px;
        border-radius: 4px;
        color: #64748b;
      }
      
      .chat-widget-close:hover {
        background: #e2e8f0;
      }
      
      .chat-widget-messages {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      
      .chat-widget-message {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      
      .chat-widget-message.user {
        flex-direction: row-reverse;
      }
      
      .chat-widget-message-avatar {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        font-weight: bold;
        color: white;
        flex-shrink: 0;
      }
      
      .chat-widget-message.user .chat-widget-message-avatar {
        background: #64748b;
      }
      
      .chat-widget-message.ai .chat-widget-message-avatar {
        background: ${bubbleColor};
      }
      
      .chat-widget-message.agent .chat-widget-message-avatar {
        background: #16a34a;
      }
      
      .chat-widget-message-content {
        max-width: 240px;
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 12px;
        line-height: 1.4;
        white-space: pre-wrap;
        word-wrap: break-word;
      }
      
      .chat-widget-message.user .chat-widget-message-content {
        background: ${bubbleColor};
        color: white;
      }
      
      .chat-widget-message.ai .chat-widget-message-content {
        background: #f1f5f9;
        color: #1e293b;
      }
      
      .chat-widget-message.agent .chat-widget-message-content {
        background: #dcfce7;
        color: #166534;
      }
      
      .chat-widget-message-time {
        font-size: 10px;
        opacity: 0.7;
        margin-top: 4px;
      }
      
      .chat-widget-input-container {
        padding: 16px;
        border-top: 1px solid #e2e8f0;
        display: flex;
        gap: 8px;
      }
      
      .chat-widget-input {
        flex: 1;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 8px 12px;
        font-size: 12px;
        outline: none;
        color: #1e293b;
        background: white;
      }
      
      .chat-widget-input:focus {
        border-color: ${bubbleColor};
      }
      
      .chat-widget-send {
        background: ${bubbleColor};
        color: white;
        border: none;
        border-radius: 8px;
        padding: 8px 12px;
        cursor: pointer;
        font-size: 12px;
      }
      
      .chat-widget-send:hover {
        background: ${adjustColor(bubbleColor, -20)};
      }
      
      .chat-widget-send:disabled {
        background: #94a3b8;
        cursor: not-allowed;
      }
      
      .chat-widget-loading {
        display: flex;
        gap: 4px;
        padding: 8px;
      }
      
      .chat-widget-loading-dot {
        width: 6px;
        height: 6px;
        background: #94a3b8;
        border-radius: 50%;
        animation: chat-widget-bounce 1.4s ease-in-out infinite both;
      }
      
      .chat-widget-loading-dot:nth-child(1) { animation-delay: -0.32s; }
      .chat-widget-loading-dot:nth-child(2) { animation-delay: -0.16s; }
      
      @keyframes chat-widget-bounce {
        0%, 80%, 100% { transform: scale(0); }
        40% { transform: scale(1); }
      }
      
      * {
        box-sizing: border-box;
      }
    `;

    return styles;
  }

  // Create and show user contact form
  function createUserContactForm() {
    const formOverlay = document.createElement('div');
    formOverlay.className = 'chat-widget-user-form-overlay';
    formOverlay.innerHTML = `
      <div class="chat-widget-user-form">
        <div class="chat-widget-user-form-header">
          <h3>Let's get started</h3>
          <p>Please provide your details to begin the conversation</p>
        </div>
        <div class="chat-widget-user-form-body">
          <div class="chat-widget-form-group">
            <label for="user-first-name">First Name</label>
            <input type="text" id="user-first-name" required />
          </div>
          <div class="chat-widget-form-group">
            <label for="user-last-name">Last Name</label>
            <input type="text" id="user-last-name" required />
          </div>
          <div class="chat-widget-form-group">
            <label for="user-email">Email Address</label>
            <input type="email" id="user-email" required />
          </div>
          <div class="chat-widget-form-actions">
            <button type="button" class="chat-widget-form-submit">Start Chat</button>
          </div>
        </div>
      </div>
    `;

    // Add form styles
    const formStyles = `
      .chat-widget-user-form-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        z-index: 1000000;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      
      .chat-widget-user-form {
        background: white;
        border-radius: 12px;
        padding: 24px;
        width: 320px;
        max-width: 90vw;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
      }
      
      .chat-widget-user-form-header h3 {
        margin: 0 0 8px 0;
        font-size: 18px;
        font-weight: 600;
        color: #1e293b;
      }
      
      .chat-widget-user-form-header p {
        margin: 0 0 20px 0;
        font-size: 14px;
        color: #64748b;
      }
      
      .chat-widget-form-group {
        margin-bottom: 16px;
      }
      
      .chat-widget-form-group label {
        display: block;
        margin-bottom: 4px;
        font-size: 12px;
        font-weight: 500;
        color: #374151;
      }
      
      .chat-widget-form-group input {
        width: 100%;
        padding: 8px 12px;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        font-size: 14px;
        outline: none;
        box-sizing: border-box;
      }
      
      .chat-widget-form-group input:focus {
        border-color: ${widgetConfig?.bubble_color || '#2563eb'};
      }
      
      .chat-widget-form-submit {
        width: 100%;
        background: ${widgetConfig?.bubble_color || '#2563eb'};
        color: white;
        border: none;
        padding: 10px 16px;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
      }
      
      .chat-widget-form-submit:hover {
        background: ${adjustColor(widgetConfig?.bubble_color || '#2563eb', -20)};
      }
    `;

    const styleSheet = document.createElement('style');
    styleSheet.textContent = formStyles;
    document.head.appendChild(styleSheet);

    document.body.appendChild(formOverlay);

    // Handle form submission
    const submitBtn = formOverlay.querySelector('.chat-widget-form-submit');
    const firstNameInput = formOverlay.querySelector('#user-first-name');
    const lastNameInput = formOverlay.querySelector('#user-last-name');
    const emailInput = formOverlay.querySelector('#user-email');

    submitBtn.addEventListener('click', () => {
      const firstName = firstNameInput.value.trim();
      const lastName = lastNameInput.value.trim();
      const email = emailInput.value.trim();

      if (!firstName || !lastName || !email) {
        alert('Please fill in all fields');
        return;
      }

      // Store the user details
      pendingUserDetails = { firstName, lastName, email };

      // Remove the form
      document.body.removeChild(formOverlay);

      // Now create the widget
      createWidget();
    });

    return formOverlay;
  }

  // Helper function to adjust color brightness
  function adjustColor(color, amount) {
    // Simple hex color adjustment
    const usePound = color[0] === '#';
    const col = usePound ? color.slice(1) : color;
    const num = parseInt(col, 16);
    let r = (num >> 16) + amount;
    let g = (num >> 8 & 0x00FF) + amount;
    let b = (num & 0x0000FF) + amount;
    r = r > 255 ? 255 : r < 0 ? 0 : r;
    g = g > 255 ? 255 : g < 0 ? 0 : g;
    b = b > 255 ? 255 : b < 0 ? 0 : b;
    return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
  }

  // Create widget HTML with dynamic configuration
  function createWidget() {
    // Add styles to page
    const styleSheet = document.createElement('style');
    styleSheet.textContent = createStyles();
    document.head.appendChild(styleSheet);

    // Create bubble
    const bubble = document.createElement('button');
    bubble.className = 'chat-widget-bubble';
    bubble.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
    `;

    // Create window with dynamic assistant name
    const assistantName = widgetConfig?.assistant_name || 'Support Assistant';
    const profileImageUrl = widgetConfig?.profile_image_url;

    const window = document.createElement('div');
    window.className = 'chat-widget-window';
    window.style.display = 'none';
    window.innerHTML = `
      <div class="chat-widget-header">
        <div class="chat-widget-header-title">
          <div class="chat-widget-avatar"${profileImageUrl ? ` style="background-image: url('${profileImageUrl}')"` : ''}>
            ${profileImageUrl ? '' : 'AI'}
          </div>
          <span>${assistantName}</span>
        </div>
        <button class="chat-widget-close">×</button>
      </div>
      <div class="chat-widget-messages" id="chat-widget-messages"></div>
      <div class="chat-widget-input-container">
        <input type="text" class="chat-widget-input" placeholder="Type your message..." id="chat-widget-input">
        <button class="chat-widget-send" id="chat-widget-send">Send</button>
      </div>
    `;

    document.body.appendChild(bubble);
    document.body.appendChild(window);

    // Add initial message with custom opening message
    const openingMessage = widgetConfig?.opening_message || "Hello! I'm here to help. How can I assist you today?";
    addMessage('ai', openingMessage);

    // Event listeners
    bubble.addEventListener('click', toggleChat);
    window.querySelector('.chat-widget-close').addEventListener('click', closeChat);

    const input = window.querySelector('#chat-widget-input');
    const sendBtn = window.querySelector('#chat-widget-send');

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') sendMessage();
    });

    return { bubble, window, input, sendBtn };
  }

  // Check if user identification is required and show form if needed
  function checkUserIdentificationRequirement() {
    const hasContactDetails = firstName || lastName || email || pendingUserDetails;

    if (widgetConfig?.require_user_identification && !hasContactDetails) {
      // Show user contact form instead of creating widget
      userContactForm = createUserContactForm();
      return true; // Form is being shown
    }

    return false; // No form needed, proceed normally
  }

  function toggleChat() {
    const window = document.querySelector('.chat-widget-window');
    const bubble = document.querySelector('.chat-widget-bubble');

    if (isOpen) {
      closeChat();
    } else {
      window.style.display = 'flex';
      setTimeout(() => window.classList.add('open'), 10);
      bubble.style.display = 'none';
      isOpen = true;
    }
  }

  function closeChat() {
    const window = document.querySelector('.chat-widget-window');
    const bubble = document.querySelector('.chat-widget-bubble');

    window.classList.remove('open');
    setTimeout(() => {
      window.style.display = 'none';
      bubble.style.display = 'flex';
    }, 200);
    isOpen = false;

    // Clean up websocket when chat is closed
    if (websocket && websocket.readyState === WebSocket.OPEN) {
      websocket.close();
      websocket = null;
      console.log('ChatWidget: Closed websocket connection');
    }
  }

  function addMessage(sender, content) {
    const messagesContainer = document.getElementById('chat-widget-messages');
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-widget-message ${sender}`;
    messageDiv.innerHTML = `
      <div class="chat-widget-message-avatar">${sender === 'user' ? 'U' : sender === 'agent' ? 'AG' : 'AI'}</div>
      <div>
        <div class="chat-widget-message-content">${content}</div>
        <div class="chat-widget-message-time">${time}</div>
      </div>
    `;

    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    messages.push({ sender, content, time });
  }

  function showLoading() {
    const messagesContainer = document.getElementById('chat-widget-messages');
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'chat-widget-message ai';
    loadingDiv.id = 'loading-message';
    loadingDiv.innerHTML = `
      <div class="chat-widget-message-avatar">AI</div>
      <div class="chat-widget-loading">
        <div class="chat-widget-loading-dot"></div>
        <div class="chat-widget-loading-dot"></div>
        <div class="chat-widget-loading-dot"></div>
      </div>
    `;
    messagesContainer.appendChild(loadingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function hideLoading() {
    const loadingMessage = document.getElementById('loading-message');
    if (loadingMessage) {
      loadingMessage.remove();
    }
  }

  async function sendMessage() {
    const input = document.getElementById('chat-widget-input');
    const sendBtn = document.getElementById('chat-widget-send');
    const message = input.value.trim();

    if (!message || isLoading) return;

    addMessage('user', message);
    input.value = '';
    isLoading = true;
    sendBtn.disabled = true;
    showLoading();

    try {
      // Generate a unique session ID for each browser session (not persisted)
      let sessionId = sessionStorage.getItem('chat-widget-session-id');
      if (!sessionId) {
        sessionId = `widget-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('chat-widget-session-id', sessionId);
      }

      // Get or create thread for anonymous session or contact
      if (!threadId) {
        const requestBody = {
          workspace_id: workspaceId,
          session_id: sessionId
        };

        // Use pending user details from form, or from widget config
        const userFirstName = pendingUserDetails?.firstName || firstName;
        const userLastName = pendingUserDetails?.lastName || lastName;
        const userEmail = pendingUserDetails?.email || email;

        // Add contact details if provided
        if (userFirstName || userLastName || userEmail) {
          if (userFirstName) requestBody.first_name = userFirstName;
          if (userLastName) requestBody.last_name = userLastName;
          if (userEmail) requestBody.email = userEmail;
        }

        const threadResponse = await fetch(`${SUPABASE_URL}/functions/v1/get-user-thread`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
          },
          body: JSON.stringify(requestBody)
        });

        if (!threadResponse.ok) throw new Error('Failed to create thread');
        const threadData = await threadResponse.json();
        threadId = threadData.thread_id;
      }

      // Send message to assistant
      const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-with-assistant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
        },
        body: JSON.stringify({
          message: message,
          workspace_id: workspaceId,
          thread_id: threadId,
          session_id: sessionId
        })
      });

      if (!response.ok) throw new Error('Failed to send message');
      const data = await response.json();

      // Clean up response (remove source citations) and preserve formatting
      const cleanedResponse = data.response
        .replace(/【\d+:\d+†[^】]*】/g, '')
        .trim();

      hideLoading();
      addMessage('ai', cleanedResponse);

      // Set up websocket connection after first message
      setupWebsocketConnection();

    } catch (error) {
      console.error('Chat error:', error);
      hideLoading();
      addMessage('ai', "Sorry, I'm having trouble connecting right now. Please try again later.");
    } finally {
      isLoading = false;
      sendBtn.disabled = false;
      input.focus();
    }
  }

  // Set up websocket connection for real-time messages
  function setupWebsocketConnection() {
    if (!threadId || websocket) {
      console.log('ChatWidget: WebSocket connection skipped - threadId:', threadId, 'existing websocket:', !!websocket);
      return;
    }

    console.log('ChatWidget: Setting up WebSocket connection for thread:', threadId);

    // Create websocket connection to our edge function
    const wsUrl = `wss://fheomnbinyecepcaignb.supabase.co/functions/v1/widget-websocket?thread_id=${threadId}&workspace_id=${workspaceId}`;
    websocket = new WebSocket(wsUrl);

    websocket.onopen = () => {
      console.log('ChatWidget: WebSocket connected');
    };

    websocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('ChatWidget: Received WebSocket message:', data);

        if (data.type === 'new_message') {
          const messageData = data.data;
          addMessage(messageData.sender, messageData.content);
        } else if (data.type === 'connected') {
          console.log('ChatWidget: WebSocket connection confirmed for thread:', data.thread_id);
        }
      } catch (error) {
        console.error('ChatWidget: Error parsing WebSocket message:', error);
      }
    };

    websocket.onclose = () => {
      console.log('ChatWidget: WebSocket connection closed');
      websocket = null;
    };

    websocket.onerror = (error) => {
      console.error('ChatWidget: WebSocket error:', error);
      websocket = null;
    };

    // Send periodic ping to keep connection alive
    const pingInterval = setInterval(() => {
      if (websocket && websocket.readyState === WebSocket.OPEN) {
        websocket.send(JSON.stringify({ type: 'ping' }));
      } else {
        clearInterval(pingInterval);
      }
    }, 30000); // Ping every 30 seconds
  }

  // Initialize widget when DOM is ready
  async function init() {
    // First fetch the widget configuration
    await fetchWidgetConfig();

    // Check if user identification is required and no contact details provided
    if (checkUserIdentificationRequirement()) {
      // Form is being shown, widget will be created after form submission
      return;
    }

    // Create the widget with the configuration
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', createWidget);
    } else {
      createWidget();
    }
  }

  init();
})();