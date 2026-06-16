import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  deleteDoc, 
  updateDoc 
} from 'firebase/firestore';
import { auth, db, logoutUser, handleFirestoreError, OperationType } from './firebase';
import { ChatChannel, ChatMessage, UserPresence } from './types';

// Importing our modular sub-components
import LoginScreen from './components/LoginScreen';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';

const INITIAL_CHANNELS: ChatChannel[] = [
  {
    id: 'general-chat',
    name: 'general-chat',
    description: 'Broad General chat room for collaborative workspace conversations and daily updates.',
    category: 'General',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'system-architecture',
    name: 'system-architecture',
    description: 'Deep technical discussions, code reviews, and infrastructure planning.',
    category: 'Tech',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'watercooler-chat',
    name: 'watercooler-chat',
    description: 'Social discussions, watercooler topics, coffee-talk.',
    category: 'Social',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'core-assist-ai',
    name: 'core-assist-ai',
    description: 'Connect with CoreAI chatbot to test Gemini prompts and system interactions!',
    category: 'Special',
    createdAt: new Date().toISOString(),
  }
];

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [userAvatarColor, setUserAvatarColor] = useState('#10b981'); // Fallback avatar color

  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [presenceList, setPresenceList] = useState<UserPresence[]>([]);
  const [currentUserPresence, setCurrentUserPresence] = useState<UserPresence | null>(null);

  // 1. Maintain Auth State Persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoaded(true);

      // On logout, clear active variables
      if (!firebaseUser) {
        setChannels([]);
        setActiveChannelId(null);
        setMessages([]);
        setPresenceList([]);
        setCurrentUserPresence(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // 2. Setup Presence logging checkin on authentication success
  useEffect(() => {
    if (!user) return;

    // Set or fetch profile color from localStorage or sticky random
    const localColorKey = `avatar-color-${user.uid}`;
    let stickyColor = localStorage.getItem(localColorKey);
    if (!stickyColor) {
      stickyColor = userAvatarColor || '#10b981';
      localStorage.setItem(localColorKey, stickyColor);
    } else {
      setUserAvatarColor(stickyColor);
    }

    const presenceRef = doc(db, 'presence', user.uid);
    const initialPresence: UserPresence = {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'User',
      avatarColor: stickyColor,
      status: 'online',
      lastActive: new Date().toISOString()
    };

    const registerPresence = async () => {
      try {
        await setDoc(presenceRef, initialPresence);
        setCurrentUserPresence(initialPresence);
      } catch (err) {
        console.error("Presencing error on startup:", err);
      }
    };
    registerPresence();

    // Setup pulse heart-beat to update lastActive presence every 2 minutes
    const beatInterval = setInterval(async () => {
      try {
        await updateDoc(presenceRef, {
          lastActive: new Date().toISOString()
        });
      } catch (err) {
        console.warn("Heartbeat update failed:", err);
      }
    }, 120000);

    return () => clearInterval(beatInterval);
  }, [user]);

  // 3. Real-time Listening to Channels, Messages, and Presence List
  // Critical directive: Only attach onSnapshot listeners if auth is ready and user is authenticated.
  useEffect(() => {
    if (!authLoaded || !user) return;

    // --- SNAPSHOT A: Workspace Channels ---
    const channelsColPath = 'channels';
    const unsubscribeChannels = onSnapshot(
      collection(db, channelsColPath),
      (snapshot) => {
        const rooms: ChatChannel[] = [];
        snapshot.forEach((doc) => {
          rooms.push(doc.data() as ChatChannel);
        });

        // Seed if zero existing rooms are bootstrapped in remote database
        if (rooms.length === 0) {
          INITIAL_CHANNELS.forEach(async (initialChan) => {
            try {
              await setDoc(doc(db, channelsColPath, initialChan.id), initialChan);
            } catch (err) {
              console.error("Error seeding initial channel:", err);
            }
          });
          setChannels(INITIAL_CHANNELS);
          if (!activeChannelId) {
            setActiveChannelId(INITIAL_CHANNELS[0].id);
          }
        } else {
          // Sort by creation time
          rooms.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
          setChannels(rooms);
          if (!activeChannelId && rooms.length > 0) {
            setActiveChannelId(rooms[0].id);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, channelsColPath);
      }
    );

    // --- SNAPSHOT B: Live Active Presence list ---
    const presenceColPath = 'presence';
    const unsubscribePresence = onSnapshot(
      collection(db, presenceColPath),
      (snapshot) => {
        const roster: UserPresence[] = [];
        snapshot.forEach((doc) => {
          roster.push(doc.data() as UserPresence);
        });
        setPresenceList(roster);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, presenceColPath);
      }
    );

    return () => {
      unsubscribeChannels();
      unsubscribePresence();
    };
  }, [authLoaded, user]);

  // --- SNAPSHOT C: Messages list matching selected channel ---
  // To keep client logic isolated, fast, and secure, we listen to all messages or filter dynamically 
  // without needing index configurations
  useEffect(() => {
    if (!authLoaded || !user || !activeChannelId) return;

    const messagesColPath = 'messages';
    const unsubscribeMessages = onSnapshot(
      collection(db, messagesColPath),
      (snapshot) => {
        const feed: ChatMessage[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data() as ChatMessage;
          if (data.channelId === activeChannelId) {
            feed.push(data);
          }
        });

        // Sort ascendingly by timestamp
        feed.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        setMessages(feed);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, messagesColPath);
      }
    );

    return () => unsubscribeMessages();
  }, [authLoaded, user, activeChannelId]);

  // -- MAIN CONTROL ACTION HANDLERS --

  // Login handler
  const handleLoginSuccess = (firebaseUser: FirebaseUser, avatarColor: string) => {
    setUserAvatarColor(avatarColor);
    localStorage.setItem(`avatar-color-${firebaseUser.uid}`, avatarColor);
    setUser(firebaseUser);
  };

  // Status updates (Online state, Bio)
  const handleUpdatePresence = async (fields: Partial<UserPresence>) => {
    if (!user) return;
    const presenceRef = doc(db, 'presence', user.uid);
    try {
      await updateDoc(presenceRef, {
        ...fields,
        lastActive: new Date().toISOString()
      });
      if (currentUserPresence) {
        setCurrentUserPresence({
          ...currentUserPresence,
          ...fields,
          lastActive: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error("Failed to commit status change:", err);
    }
  };

  // Add Room custom channels
  const handleAddChannel = async (newChan: Omit<ChatChannel, 'id' | 'createdAt'>) => {
    const id = `room-${Math.random().toString(36).substring(2, 11)}`;
    const fullChan: ChatChannel = {
      ...newChan,
      id,
      createdAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, 'channels', id), fullChan);
      setActiveChannelId(id);
    } catch (err) {
      console.error("Failed to register room:", err);
    }
  };

  // Send message
  const handleSendMessage = async (text: string, replyTo: ChatMessage['replyTo']) => {
    if (!user || !activeChannelId) return;
    const msgId = `msg-${Math.random().toString(36).substring(2, 15)}`;
    const newMsg: ChatMessage = {
      id: msgId,
      channelId: activeChannelId,
      userId: user.uid,
      userName: user.displayName || user.email?.split('@')[0] || 'User',
      userAvatarColor: userAvatarColor,
      userEmail: user.email || undefined,
      text,
      timestamp: new Date().toISOString(),
      reactions: {},
      replyTo
    };

    try {
      await setDoc(doc(db, 'messages', msgId), newMsg);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `messages/${msgId}`);
    }
  };

  // Delete message
  const handleDeleteMessage = async (msgId: string) => {
    try {
      await deleteDoc(doc(db, 'messages', msgId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `messages/${msgId}`);
    }
  };

  // Emoji Reactions sync
  const handleReactToMessage = async (msgId: string, emoji: string) => {
    if (!user) return;
    
    const messageDocRef = doc(db, 'messages', msgId);
    
    // Find message locally to check existing reactions state
    const targetMsg = messages.find((m) => m.id === msgId);
    if (!targetMsg) return;

    const currentReactions = targetMsg.reactions || {};
    const existingUsers = currentReactions[emoji] || [];

    let updatedUsers: string[] = [];
    if (existingUsers.includes(user.uid)) {
      // Remove reaction if already reacted
      updatedUsers = existingUsers.filter((uid) => uid !== user.uid);
    } else {
      // Add reaction
      updatedUsers = [...existingUsers, user.uid];
    }

    const nextReactions = {
      ...currentReactions,
      [emoji]: updatedUsers
    };

    try {
      await updateDoc(messageDocRef, {
        reactions: nextReactions
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `messages/${msgId}`);
    }
  };

  // Server-side AI assistant trigger
  const handleTriggerAIBot = async (roomName: string, messagesLogs: { role: 'user' | 'model'; text: string }[]) => {
    try {
      const response = await fetch('/api/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: messagesLogs, roomName }),
      });
      const data = await response.json();
      if (data.error) {
        console.error("AI returned error:", data.error);
        return null;
      }
      
      const botMsgId = `ai-msg-${Math.random().toString(36).substring(2, 15)}`;
      const botMsg: ChatMessage = {
        id: botMsgId,
        channelId: activeChannelId || 'general-chat',
        userId: 'CoreAI',
        userName: 'CoreAI Workspace AI',
        userAvatarColor: '#6366f1',
        text: data.text || 'Assistant could not generate a response.',
        timestamp: new Date().toISOString()
      };
      
      await setDoc(doc(db, 'messages', botMsgId), botMsg);
      return data.text || '';
    } catch (err) {
      console.error("AI agent interaction failure:", err);
      return null;
    }
  };

  if (!authLoaded) {
    return (
      <div id="loader-stage" className="min-h-screen bg-slate-950 flex flex-col items-center justify-center font-mono text-slate-500 text-xs">
        <div className="h-6 w-6 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
        <span>STARTING CORE-AUTHENTICATION LOBBIES...</span>
      </div>
    );
  }

  // If not logged in, prompt sign in credentials
  if (!user) {
    return <LoginScreen onSuccess={handleLoginSuccess} />;
  }

  const activeChannelObj = channels.find((r) => r.id === activeChannelId) || null;

  return (
    <div id="workspace-stage" className="flex h-screen w-screen bg-slate-950 overflow-hidden font-sans">
      
      {/* Navigator Sidebar Panel */}
      <Sidebar
        currentUser={user}
        userAvatarColor={userAvatarColor}
        channels={channels}
        activeChannelId={activeChannelId}
        onSelectChannel={setActiveChannelId}
        onAddChannel={handleAddChannel}
        presenceList={presenceList}
        currentUserPresence={currentUserPresence}
        onUpdatePresence={handleUpdatePresence}
      />

      {/* Primary Conversation Workstation */}
      <ChatArea
        currentUser={user}
        userAvatarColor={userAvatarColor}
        activeChannel={activeChannelObj}
        messages={messages}
        onSendMessage={handleSendMessage}
        onDeleteMessage={handleDeleteMessage}
        onReactToMessage={handleReactToMessage}
        onTriggerAIBot={handleTriggerAIBot}
      />

    </div>
  );
}
