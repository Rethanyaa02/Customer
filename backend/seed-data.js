import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';
import Workspace from './models/Workspace.js';
import WorkspaceMember from './models/WorkspaceMember.js';
import Contact from './models/Contact.js';
import ContactInteraction from './models/ContactInteraction.js';
import UserThread from './models/UserThread.js';
import WidgetConfiguration from './models/WidgetConfiguration.js';

dotenv.config({ path: './config.env' });

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected for seeding');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const seedData = async () => {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Workspace.deleteMany({});
    await WorkspaceMember.deleteMany({});
    await Contact.deleteMany({});
    await ContactInteraction.deleteMany({});
    await UserThread.deleteMany({});
    await WidgetConfiguration.deleteMany({});

    console.log('Cleared existing data');

    // Create a test user
    const user = new User({
      email: 'krishnapraichura@gmail.com',
      full_name: 'Krishna Prai',
      avatar_url: null
    });
    await user.save();
    console.log('Created test user:', user.email);

    // Create a test workspace
    const workspace = new Workspace({
      name: 'Test Workspace',
      owner_id: user._id.toString(),
      workspace_id: `workspace_${Date.now()}`,
      subscription_plan: 'free',
      ai_agent_config: {
        model: 'gpt-4',
        temperature: 0.7,
        max_tokens: 1000
      }
    });
    await workspace.save();
    console.log('Created test workspace:', workspace.name);

    // Add user to workspace
    const workspaceMember = new WorkspaceMember({
      workspace_id: workspace._id,
      user_id: user._id,
      role: 'admin'
    });
    await workspaceMember.save();
    console.log('Added user to workspace');

    // Create test contacts
    const contact1 = new Contact({
      workspace_id: workspace._id,
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1234567890',
      avatar_url: null,
      tags: ['customer', 'premium'],
      status: 'active'
    });
    await contact1.save();

    const contact2 = new Contact({
      workspace_id: workspace._id,
      name: 'Jane Smith',
      email: 'jane@example.com',
      phone: '+0987654321',
      avatar_url: null,
      tags: ['customer'],
      status: 'active'
    });
    await contact2.save();
    console.log('Created test contacts');

    // Create test threads
    const thread1 = new UserThread({
      workspace_id: workspace._id,
      thread_id: 'thread_123',
      contact_id: contact1._id,
      session_id: 'session_123',
      is_anonymous: false
    });
    await thread1.save();

    const thread2 = new UserThread({
      workspace_id: workspace._id,
      thread_id: 'thread_456',
      contact_id: contact2._id,
      session_id: 'session_456',
      is_anonymous: false
    });
    await thread2.save();
    console.log('Created test threads');

    // Create test conversations/interactions
    const interaction1 = new ContactInteraction({
      workspace_id: workspace._id,
      contact_id: contact1._id,
      thread_id: 'thread_123',
      interaction_type: 'chat',
      subject: 'General Inquiry',
      content: 'Hello, I have a question about your services.',
      status: 'pending',
      metadata: {
        sender: 'customer',
        type: 'message'
      }
    });
    await interaction1.save();

    const interaction2 = new ContactInteraction({
      workspace_id: workspace._id,
      contact_id: contact1._id,
      thread_id: 'thread_123',
      interaction_type: 'chat',
      subject: 'General Inquiry',
      content: 'Hi! I\'d be happy to help you with any questions about our services. What would you like to know?',
      status: 'completed',
      metadata: {
        sender: 'assistant',
        type: 'message'
      }
    });
    await interaction2.save();

    const interaction3 = new ContactInteraction({
      workspace_id: workspace._id,
      contact_id: contact2._id,
      thread_id: 'thread_456',
      interaction_type: 'email',
      subject: 'Support Request',
      content: 'I need help with my account setup.',
      status: 'in_progress',
      metadata: {
        sender: 'customer',
        type: 'email'
      }
    });
    await interaction3.save();
    console.log('Created test conversations');

    // Create widget configuration
    const widgetConfig = new WidgetConfiguration({
      workspace_id: workspace._id,
      position: 'bottom-right',
      assistant_name: 'Support Assistant',
      profile_image_url: null,
      bubble_color: '#2563eb',
      window_size: 'small',
      opening_message: "Hello! I'm here to help. How can I assist you today?",
      require_user_identification: false
    });
    await widgetConfig.save();
    console.log('Created widget configuration');

    console.log('Database seeded successfully!');
    console.log('Workspace ID:', workspace._id.toString());
    console.log('User ID:', user._id.toString());

  } catch (error) {
    console.error('Seeding error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB disconnected');
  }
};

// Run the seeding
connectDB().then(() => {
  seedData();
}); 