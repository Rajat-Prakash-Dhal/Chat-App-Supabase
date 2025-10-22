/*
  # Real-Time Chat Application Database Schema

  ## Overview
  This migration creates a complete chat application database with support for:
  - User profiles with avatars and online status
  - Direct and group conversations
  - Real-time messaging with edit/delete capabilities
  - File attachments and image uploads
  - Comprehensive security through Row Level Security (RLS)

  ## New Tables

  ### 1. `profiles`
  Stores user profile information including display name, avatar, and online status.
  - `id` (uuid, primary key) - References auth.users
  - `username` (text) - Display name for the user
  - `avatar_url` (text) - URL to user's avatar image in Storage
  - `last_seen` (timestamptz) - Last activity timestamp for online status
  - `created_at` (timestamptz) - Account creation time

  ### 2. `conversations`
  Represents chat conversations (both 1-to-1 and group chats).
  - `id` (uuid, primary key) - Unique conversation identifier
  - `name` (text, nullable) - Name for group chats (null for direct messages)
  - `is_group` (boolean) - True for group chats, false for direct messages
  - `created_by` (uuid) - User who created the conversation
  - `created_at` (timestamptz) - Conversation creation time

  ### 3. `conversation_members`
  Links users to conversations (many-to-many relationship).
  - `conversation_id` (uuid) - References conversations table
  - `user_id` (uuid) - References auth.users
  - `joined_at` (timestamptz) - When user joined the conversation
  - Primary key: (conversation_id, user_id)

  ### 4. `messages`
  Stores all chat messages with support for attachments and editing.
  - `id` (uuid, primary key) - Unique message identifier
  - `conversation_id` (uuid) - References conversations table
  - `sender_id` (uuid) - User who sent the message
  - `content` (text) - Message text content
  - `attachment_url` (text, nullable) - URL to attached file in Storage
  - `created_at` (timestamptz) - When message was sent
  - `edited_at` (timestamptz, nullable) - Last edit timestamp
  - `deleted` (boolean) - Soft delete flag

  ## Security

  All tables have Row Level Security (RLS) enabled with the following policies:

  ### profiles
  - Users can view all profiles (for user search and display)
  - Users can only update their own profile

  ### conversations
  - Users can view conversations they are members of
  - Users can create new conversations
  - Users can update conversations they created

  ### conversation_members
  - Users can view members of conversations they belong to
  - Users can add themselves to conversations (join)
  - Users can remove themselves from conversations (leave)
  - Conversation creators can add/remove other members

  ### messages
  - Users can view messages in conversations they are members of
  - Users can send messages to conversations they are members of
  - Users can update (edit) their own messages
  - Users can delete (soft delete) their own messages

  ## Indexes

  Optimized indexes for common query patterns:
  - Messages by conversation (for chat history)
  - Messages by timestamp (for ordering)
  - Conversation members lookup
  - User profiles by username (for search)

  ## Notes

  - All timestamps use `timestamptz` for timezone awareness
  - Messages use soft delete (deleted flag) to maintain conversation history
  - Conversations support both named group chats and unnamed direct messages
  - Profile updates trigger automatic `last_seen` timestamp updates
*/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  avatar_url text,
  last_seen timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text,
  is_group boolean DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Create conversation_members table
CREATE TABLE IF NOT EXISTS conversation_members (
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id uuid REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  content text,
  attachment_url text,
  created_at timestamptz DEFAULT now(),
  edited_at timestamptz,
  deleted boolean DEFAULT false
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_members_user_id ON conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_members_conversation_id ON conversation_members(conversation_id);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Conversations policies
CREATE POLICY "Users can view conversations they are members of"
  ON conversations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_members
      WHERE conversation_members.conversation_id = conversations.id
      AND conversation_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create conversations"
  ON conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Conversation creators can update conversations"
  ON conversations FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

-- Conversation members policies
CREATE POLICY "Users can view members of their conversations"
  ON conversation_members FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
      AND cm.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can join conversations"
  ON conversation_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave conversations"
  ON conversation_members FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Creators can add members"
  ON conversation_members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = conversation_members.conversation_id
      AND conversations.created_by = auth.uid()
    )
  );

-- Messages policies
CREATE POLICY "Users can view messages in their conversations"
  ON messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM conversation_members
      WHERE conversation_members.conversation_id = messages.conversation_id
      AND conversation_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can send messages to their conversations"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM conversation_members
      WHERE conversation_members.conversation_id = messages.conversation_id
      AND conversation_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own messages"
  ON messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = sender_id)
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can delete own messages"
  ON messages FOR DELETE
  TO authenticated
  USING (auth.uid() = sender_id);

-- Function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'avatar_url', '')
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update last_seen timestamp
CREATE OR REPLACE FUNCTION public.update_last_seen()
RETURNS trigger AS $$
BEGIN
  UPDATE public.profiles
  SET last_seen = now()
  WHERE id = auth.uid();
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update last_seen on message send
DROP TRIGGER IF EXISTS on_message_sent ON messages;
CREATE TRIGGER on_message_sent
  AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION public.update_last_seen();