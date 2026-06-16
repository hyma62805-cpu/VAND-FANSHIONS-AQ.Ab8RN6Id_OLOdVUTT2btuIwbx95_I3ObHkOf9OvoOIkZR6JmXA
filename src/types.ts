export interface ChatChannel {
  id: string;
  name: string;
  description: string;
  category: 'General' | 'Tech' | 'Social' | 'Special';
  createdAt: string;
  isCustom?: boolean;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  userId: string;
  userName: string;
  userAvatarColor: string;
  userEmail?: string;
  text: string;
  timestamp: string; // ISO string
  reactions?: Record<string, string[]>; // Map of emoji -> list of userIds
  replyTo?: {
    id: string;
    userName: string;
    text: string;
  };
}

export interface UserPresence {
  uid: string;
  displayName: string;
  avatarColor: string;
  status: 'online' | 'away' | 'offline';
  bio?: string;
  lastActive: string;
}
