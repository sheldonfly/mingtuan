import { useState } from 'react';
import { Text, View, ScrollView, Input, Button } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

type ChatType = 'group' | 'cs';

type Message = {
  id: string;
  senderUserId: string;
  senderName?: string;
  senderRole?: string;
  msgType: string;
  content: string;
  createdAt?: string;
};

function formatTime(s?: string): string {
  if (!s) return '';
  return s.replace('T', ' ').slice(5, 16);
}

export default function ChatRoomPage() {
  const router = useRouter();
  const type = (router.params.type === 'group' ? 'group' : 'cs') as ChatType;
  const id = router.params.id || '';
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [scrollTo, setScrollTo] = useState('');

  const fetchHeader = async () => {
    if (!id) return;
    try {
      if (type === 'group') {
        const res = await request<{ success: boolean; chat: any }>(
          `/api/community/chats/${id}`,
          { auth: false }
        );
        if (res?.success) {
          setTitle(res.chat?.name || '群聊');
          setSubtitle(`${res.chat?.memberCount || 0}人 · ${res.chat?.notice || ''}`);
        }
      } else {
        setTitle('客服会话');
      }
    } catch {
      // ignore
    }
  };

  const fetchMessages = async () => {
    const user = getCurrentUser();
    if (!id) return;
    const url =
      type === 'group'
        ? `/api/community/chats/${id}/messages?userId=${user?.id || ''}&limit=100`
        : `/api/community/cs/conversations/${id}/messages?userId=${user?.id || ''}&limit=100`;
    try {
      const res = await request<{ success: boolean; list: Message[] }>(url);
      const list = Array.isArray(res?.list) ? res.list : [];
      setMessages(list);
      if (list.length > 0) {
        setScrollTo(`m_${list[list.length - 1].id}`);
      }
    } catch {
      setMessages([]);
    }
  };

  useDidShow(() => {
    fetchHeader();
    fetchMessages();
  });

  const onSend = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    const text = input.trim();
    if (!text) return;
    const url =
      type === 'group'
        ? `/api/community/chats/${id}/messages`
        : `/api/community/cs/conversations/${id}/messages`;
    try {
      const res = await request<{ success: boolean; message?: string }>(url, {
        method: 'POST',
        data: {
          senderUserId: user.id,
          senderName: user.nickname || user.name || '我',
          msgType: 'text',
          content: text
        }
      });
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '发送失败', icon: 'none' });
        return;
      }
      setInput('');
      fetchMessages();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '发送失败', icon: 'none' });
    }
  };

  const me = getCurrentUser();

  return (
    <View className='chat-room'>
      <View className='chat-room__header'>
        <Text className='chat-room__title'>{title || (type === 'group' ? '群聊' : '客服会话')}</Text>
        {subtitle && <Text className='chat-room__sub'>{subtitle}</Text>}
      </View>

      <ScrollView className='chat-room__scroll' scrollY scrollIntoView={scrollTo}>
        {messages.length === 0 ? (
          <Text className='chat-room__empty'>来发个招呼吧～</Text>
        ) : (
          messages.map((m) => {
            const isMe = me?.id === m.senderUserId;
            return (
              <View key={m.id} id={`m_${m.id}`}>
                <Text className='chat-room__time'>{formatTime(m.createdAt)}</Text>
                <View className={`chat-room__msg ${isMe ? 'chat-room__msg--me' : ''}`}>
                  <View className={`chat-room__avatar ${isMe ? 'chat-room__avatar--me' : ''}`}>
                    <Text>
                      {(m.senderName || (isMe ? '我' : '友')).slice(0, 1)}
                    </Text>
                  </View>
                  <View className='chat-room__bubble-wrap'>
                    {!isMe && m.senderName && (
                      <Text className='chat-room__sender'>{m.senderName}</Text>
                    )}
                    <View className={`chat-room__bubble ${isMe ? 'chat-room__bubble--me' : ''}`}>
                      <Text>{m.content}</Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View className='chat-room__input-bar'>
        <Input
          className='chat-room__input'
          placeholder='输入消息...'
          value={input}
          onInput={(e) => setInput(e.detail.value)}
          confirmType='send'
          onConfirm={onSend}
        />
        <Button className='chat-room__send' onClick={onSend}>
          发送
        </Button>
      </View>
    </View>
  );
}
