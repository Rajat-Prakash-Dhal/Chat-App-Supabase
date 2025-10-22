import { useEffect, useState, useRef } from 'react';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { chatService } from '../services/chat';
import { storageService } from '../services/storage';
import { useAuth } from '../context/AuthContext';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { Profile } from '../lib/supabaseClient';
import { RealtimeChannel } from '@supabase/supabase-js';

interface MessageWithProfile {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  content: string | null;
  attachment_url: string | null;
  created_at: string;
  edited_at: string | null;
  deleted: boolean;
  profiles: Profile;
}

interface ChatWindowProps {
  conversationId: string;
  onBack: () => void;
}

export const ChatWindow = ({ conversationId, onBack }: ChatWindowProps) => {
  const [messages, setMessages] = useState<MessageWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [conversationName, setConversationName] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    loadMessages();
    loadConversationInfo();

    const insertChannel = chatService.subscribeToMessages(conversationId, (newMessage) => {
      loadMessages();
    });

    const updateChannel = chatService.subscribeToMessageUpdates(conversationId, (updatedMessage) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === updatedMessage.id
            ? { ...msg, ...updatedMessage }
            : msg
        )
      );
    });

    return () => {
      chatService.unsubscribe(insertChannel);
      chatService.unsubscribe(updateChannel);
    };
  }, [conversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = async () => {
    try {
      const data = await chatService.getMessages(conversationId);
      setMessages(data as MessageWithProfile[]);
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadConversationInfo = async () => {
    if (!user) return;

    try {
      const conversations = await chatService.getConversationWithLastMessage(user.id);
      const current = conversations.find((c) => c.id === conversationId);
      if (current) {
        if (current.is_group) {
          setConversationName(current.name || 'Group Chat');
        } else {
          setConversationName(current.otherMembers[0]?.username || 'Unknown User');
        }
      }
    } catch (error) {
      console.error('Error loading conversation info:', error);
    }
  };

  const handleSendMessage = async (content: string, file?: File) => {
    if (!user) return;

    let attachmentUrl: string | undefined;

    if (file) {
      try {
        attachmentUrl = await storageService.uploadAttachment(user.id, file);
      } catch (error) {
        console.error('Error uploading file:', error);
        throw error;
      }
    }

    await chatService.sendMessage(conversationId, user.id, content, attachmentUrl);
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    try {
      await chatService.updateMessage(messageId, newContent);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId
            ? { ...msg, content: newContent, edited_at: new Date().toISOString() }
            : msg
        )
      );
    } catch (error) {
      console.error('Error editing message:', error);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await chatService.deleteMessage(messageId);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, deleted: true } : msg
        )
      );
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-50 dark:bg-gray-900">
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex items-center gap-3">
        <button
          onClick={onBack}
          className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>

        <div className="flex-1">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{conversationName}</h2>
        </div>

        <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition">
          <MoreVertical className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500 dark:text-gray-400">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble
                key={message.id}
                id={message.id}
                content={message.content}
                attachmentUrl={message.attachment_url}
                createdAt={message.created_at}
                editedAt={message.edited_at}
                deleted={message.deleted}
                sender={message.profiles}
                isOwnMessage={message.sender_id === user?.id}
                onEdit={handleEditMessage}
                onDelete={handleDeleteMessage}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <MessageInput onSendMessage={handleSendMessage} />
    </div>
  );
};
