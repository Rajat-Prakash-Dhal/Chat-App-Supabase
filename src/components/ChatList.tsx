import { useEffect, useState } from 'react';
import { MessageCircle, Search, Plus, Users } from 'lucide-react';
import { chatService } from '../services/chat';
import { useAuth } from '../context/AuthContext';
import { Profile } from '../lib/supabaseClient';

interface ConversationItem {
  id: string;
  name: string | null;
  is_group: boolean;
  created_at: string;
  lastMessage?: any;
  otherMembers: Profile[];
}

interface ChatListProps {
  onSelectConversation: (conversationId: string) => void;
  selectedConversationId: string | null;
  onNewChat: () => void;
}

export const ChatList = ({ onSelectConversation, selectedConversationId, onNewChat }: ChatListProps) => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    loadConversations();
  }, [user]);

  const loadConversations = async () => {
    if (!user) return;

    try {
      const data = await chatService.getConversationWithLastMessage(user.id);
      setConversations(data as ConversationItem[]);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getConversationName = (conv: ConversationItem) => {
    if (conv.is_group) {
      return conv.name || 'Group Chat';
    }
    return conv.otherMembers[0]?.username || 'Unknown User';
  };

  const getConversationAvatar = (conv: ConversationItem) => {
    if (conv.is_group) {
      return null;
    }
    return conv.otherMembers[0]?.avatar_url;
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  const filteredConversations = conversations.filter(conv =>
    getConversationName(conv).toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="w-full lg:w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="w-full lg:w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Messages</h2>
          <button
            onClick={onNewChat}
            className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
            title="New Chat"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <MessageCircle className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No conversations yet</p>
            <button
              onClick={onNewChat}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Start a chat
            </button>
          </div>
        ) : (
          filteredConversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => onSelectConversation(conv.id)}
              className={`w-full p-4 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-gray-700 transition ${
                selectedConversationId === conv.id ? 'bg-blue-50 dark:bg-gray-700' : ''
              }`}
            >
              <div className="flex-shrink-0">
                {conv.is_group ? (
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                    <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                ) : getConversationAvatar(conv) ? (
                  <img
                    src={getConversationAvatar(conv)!}
                    alt={getConversationName(conv)}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center">
                    <span className="text-lg font-semibold text-gray-600 dark:text-gray-300">
                      {getConversationName(conv).charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                    {getConversationName(conv)}
                  </h3>
                  {conv.lastMessage && (
                    <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                      {formatTime(conv.lastMessage.created_at)}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
                  {conv.lastMessage?.content || 'No messages yet'}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
