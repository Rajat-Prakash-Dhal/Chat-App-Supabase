import { useState } from 'react';
import { Edit2, Trash2, Check, X } from 'lucide-react';
import { Profile } from '../lib/supabaseClient';

interface MessageBubbleProps {
  id: string;
  content: string | null;
  attachmentUrl: string | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  sender: Profile;
  isOwnMessage: boolean;
  onEdit: (messageId: string, newContent: string) => void;
  onDelete: (messageId: string) => void;
}

export const MessageBubble = ({
  id,
  content,
  attachmentUrl,
  createdAt,
  editedAt,
  deleted,
  sender,
  isOwnMessage,
  onEdit,
  onDelete,
}: MessageBubbleProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(content || '');

  const handleSaveEdit = () => {
    if (editContent.trim()) {
      onEdit(id, editContent.trim());
      setIsEditing(false);
    }
  };

  const handleCancelEdit = () => {
    setEditContent(content || '');
    setIsEditing(false);
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  if (deleted) {
    return (
      <div className={`flex items-start gap-2 mb-4 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
        <div className="max-w-[70%]">
          <div className={`px-4 py-2 rounded-2xl ${
            isOwnMessage
              ? 'bg-gray-200 dark:bg-gray-700'
              : 'bg-gray-100 dark:bg-gray-800'
          }`}>
            <p className="text-sm text-gray-500 dark:text-gray-400 italic">Message deleted</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-start gap-2 mb-4 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
      {!isOwnMessage && (
        <div className="flex-shrink-0">
          {sender.avatar_url ? (
            <img
              src={sender.avatar_url}
              alt={sender.username}
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center">
              <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                {sender.username.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="max-w-[70%] group">
        {!isOwnMessage && (
          <p className="text-xs text-gray-600 dark:text-gray-400 mb-1 ml-1">{sender.username}</p>
        )}

        <div className={`px-4 py-2 rounded-2xl ${
          isOwnMessage
            ? 'bg-blue-600 text-white'
            : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
        }`}>
          {attachmentUrl && (
            <div className="mb-2">
              <img
                src={attachmentUrl}
                alt="Attachment"
                className="rounded-lg max-w-full h-auto cursor-pointer hover:opacity-90 transition"
                onClick={() => window.open(attachmentUrl, '_blank')}
              />
            </div>
          )}

          {isEditing ? (
            <div>
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full px-2 py-1 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500"
                rows={2}
              />
              <div className="flex gap-2 mt-2">
                <button
                  onClick={handleSaveEdit}
                  className="p-1 rounded hover:bg-blue-700 transition"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="p-1 rounded hover:bg-blue-700 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
          )}
        </div>

        <div className="flex items-center gap-2 mt-1 ml-1">
          <span className={`text-xs ${
            isOwnMessage ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500 dark:text-gray-400'
          }`}>
            {formatTime(createdAt)}
            {editedAt && ' (edited)'}
          </span>

          {isOwnMessage && !isEditing && (
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setIsEditing(true)}
                className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                title="Edit"
              >
                <Edit2 className="w-3 h-3 text-gray-600 dark:text-gray-400" />
              </button>
              <button
                onClick={() => onDelete(id)}
                className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                title="Delete"
              >
                <Trash2 className="w-3 h-3 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
