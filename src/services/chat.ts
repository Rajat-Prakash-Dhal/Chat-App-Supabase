import { supabase, Conversation, Message, Profile } from '../lib/supabaseClient';
import { RealtimeChannel } from '@supabase/supabase-js';

export const chatService = {
  async getConversations(userId: string) {
    const { data, error } = await supabase
      .from('conversation_members')
      .select(`
        conversation_id,
        conversations (
          id,
          name,
          is_group,
          created_by,
          created_at
        )
      `)
      .eq('user_id', userId);

    if (error) throw error;
    return data?.map(item => item.conversations).filter(Boolean) as Conversation[];
  },

  async getConversationWithLastMessage(userId: string) {
    const conversations = await this.getConversations(userId);

    const conversationsWithDetails = await Promise.all(
      conversations.map(async (conv) => {
        const { data: lastMessage } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', conv.id)
          .eq('deleted', false)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const { data: members } = await supabase
          .from('conversation_members')
          .select('user_id, profiles!inner(id, username, avatar_url)')
          .eq('conversation_id', conv.id)
          .neq('user_id', userId);

        const otherMembers = members?.map(m => (m.profiles as unknown as Profile)) || [];

        return {
          ...conv,
          lastMessage,
          otherMembers,
        };
      })
    );

    return conversationsWithDetails.sort((a, b) => {
      const aTime = a.lastMessage?.created_at || a.created_at;
      const bTime = b.lastMessage?.created_at || b.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });
  },

  async getMessages(conversationId: string) {
    const { data, error } = await supabase
      .from('messages')
      .select('*, profiles!messages_sender_id_fkey(id, username, avatar_url)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
  },

  async sendMessage(conversationId: string, senderId: string, content: string, attachmentUrl?: string) {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: senderId,
        content,
        attachment_url: attachmentUrl || null,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateMessage(messageId: string, content: string) {
    const { data, error } = await supabase
      .from('messages')
      .update({
        content,
        edited_at: new Date().toISOString(),
      })
      .eq('id', messageId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async deleteMessage(messageId: string) {
    const { error } = await supabase
      .from('messages')
      .update({ deleted: true })
      .eq('id', messageId);

    if (error) throw error;
  },

  async createDirectConversation(userId: string, otherUserId: string) {
    const existingConv = await supabase
      .from('conversation_members')
      .select('conversation_id, conversations!inner(is_group)')
      .eq('user_id', userId);

    if (existingConv.data) {
      for (const conv of existingConv.data) {
        if (!(conv.conversations as any).is_group) {
          const { data: members } = await supabase
            .from('conversation_members')
            .select('user_id')
            .eq('conversation_id', conv.conversation_id);

          if (members?.length === 2 && members.some(m => m.user_id === otherUserId)) {
            return conv.conversation_id;
          }
        }
      }
    }

    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .insert({
        is_group: false,
        created_by: userId,
      })
      .select()
      .single();

    if (convError) throw convError;

    const { error: member1Error } = await supabase
      .from('conversation_members')
      .insert({ conversation_id: conversation.id, user_id: userId });

    const { error: member2Error } = await supabase
      .from('conversation_members')
      .insert({ conversation_id: conversation.id, user_id: otherUserId });

    if (member1Error || member2Error) throw member1Error || member2Error;

    return conversation.id;
  },

  async createGroupConversation(userId: string, name: string, memberIds: string[]) {
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .insert({
        name,
        is_group: true,
        created_by: userId,
      })
      .select()
      .single();

    if (convError) throw convError;

    const allMembers = [userId, ...memberIds];
    const { error: membersError } = await supabase
      .from('conversation_members')
      .insert(allMembers.map(id => ({ conversation_id: conversation.id, user_id: id })));

    if (membersError) throw membersError;

    return conversation.id;
  },

  subscribeToMessages(conversationId: string, callback: (message: Message) => void): RealtimeChannel {
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          callback(payload.new as Message);
        }
      )
      .subscribe();

    return channel;
  },

  subscribeToMessageUpdates(conversationId: string, callback: (message: Message) => void): RealtimeChannel {
    const channel = supabase
      .channel(`message-updates:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          callback(payload.new as Message);
        }
      )
      .subscribe();

    return channel;
  },

  async searchUsers(query: string, currentUserId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', `%${query}%`)
      .neq('id', currentUserId)
      .limit(10);

    if (error) throw error;
    return data;
  },

  unsubscribe(channel: RealtimeChannel) {
    supabase.removeChannel(channel);
  },
};
