import { useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { go } from '@/components/page-shell';
import './index.scss';

type Tab = 'cs' | 'chat';
type Role = 'buyer' | 'seller';

type Conversation = {
  id: string;
  buyerUserId: string;
  sellerUserId: string;
  peerNickname?: string;
  peerAvatar?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  myUnread?: number;
};

type Chat = {
  id: string;
  name: string;
  ownerUserId: string;
  memberCount: number;
  notice?: string;
  updatedAt?: string;
  unread?: number;
};

function formatTime(s?: string): string {
  if (!s) return '';
  return s.slice(5, 16).replace('T', ' ');
}

export default function ChatListPage() {
  const [tab, setTab] = useState<Tab>('cs');
  const [role, setRole] = useState<Role>('buyer');
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);

  const fetchAll = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    try {
      const [cRes, gRes] = await Promise.all([
        request<{ success: boolean; list: Conversation[] }>(
          `/api/community/cs/conversations?userId=${user.id}&role=${role}`
        ),
        request<{ success: boolean; list: Chat[] }>(
          `/api/community/chats?userId=${user.id}`
        )
      ]);
      setConvs(Array.isArray(cRes?.list) ? cRes.list : []);
      setChats(Array.isArray(gRes?.list) ? gRes.list : []);
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '加载失败', icon: 'none' });
    }
  };

  useDidShow(() => {
    fetchAll();
  });

  return (
    <View className='chat-list'>
      <View className='chat-list__tabs'>
        <View
          className={`chat-list__tab ${tab === 'cs' ? 'chat-list__tab--active' : ''}`}
          onClick={() => setTab('cs')}
        >
          客服会话
        </View>
        <View
          className={`chat-list__tab ${tab === 'chat' ? 'chat-list__tab--active' : ''}`}
          onClick={() => setTab('chat')}
        >
          团购群聊
        </View>
      </View>

      {tab === 'cs' && (
        <>
          <View className='chat-list__role-toggle'>
            <View
              className={`chat-list__role ${role === 'buyer' ? 'chat-list__role--active' : ''}`}
              onClick={() => {
                setRole('buyer');
                setTimeout(fetchAll, 0);
              }}
            >
              我作为买家
            </View>
            <View
              className={`chat-list__role ${role === 'seller' ? 'chat-list__role--active' : ''}`}
              onClick={() => {
                setRole('seller');
                setTimeout(fetchAll, 0);
              }}
            >
              我作为团长
            </View>
          </View>
          <View className='chat-list__list'>
            {convs.length === 0 ? (
              <Text className='chat-list__empty'>暂无会话</Text>
            ) : (
              convs.map((c) => {
                const peer = c.peerNickname || (role === 'buyer' ? '团长' : '买家');
                return (
                  <View
                    key={c.id}
                    className='chat-list__item'
                    onClick={() => go(`/pages/chat-room/index?type=cs&id=${c.id}`)}
                  >
                    <View className='chat-list__avatar'>
                      <Text>{peer.slice(0, 1)}</Text>
                    </View>
                    <View className='chat-list__main'>
                      <View className='chat-list__row'>
                        <Text className='chat-list__name'>{peer}</Text>
                        <Text className='chat-list__time'>{formatTime(c.lastMessageAt)}</Text>
                      </View>
                      <View className='chat-list__row'>
                        <Text className='chat-list__last'>
                          {c.lastMessage || '点击查看历史消息'}
                        </Text>
                        {Number(c.myUnread || 0) > 0 && (
                          <Text className='chat-list__badge'>{c.myUnread}</Text>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </>
      )}

      {tab === 'chat' && (
        <View className='chat-list__list'>
          {chats.length === 0 ? (
            <Text className='chat-list__empty'>还没有加入的群聊</Text>
          ) : (
            chats.map((c) => (
              <View
                key={c.id}
                className='chat-list__item'
                onClick={() => go(`/pages/chat-room/index?type=group&id=${c.id}`)}
              >
                <View className='chat-list__avatar'>
                  <Text>{c.name.slice(0, 1)}</Text>
                </View>
                <View className='chat-list__main'>
                  <View className='chat-list__row'>
                    <Text className='chat-list__name'>{c.name}</Text>
                    <Text className='chat-list__time'>{formatTime(c.updatedAt)}</Text>
                  </View>
                  <View className='chat-list__row'>
                    <Text className='chat-list__last'>
                      {c.notice || `群成员${c.memberCount}人`}
                    </Text>
                    {Number(c.unread || 0) > 0 && (
                      <Text className='chat-list__badge'>{c.unread}</Text>
                    )}
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}
