import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { isLoggedIn, requireLogin } from '@/lib/auth-guard';
import { getCurrentUser } from '@/lib/storage';
import { messages as mockMessages } from '@/lib/mock';
import './index.scss';

type MsgType = 'system' | 'order' | 'promotion' | 'chat';

interface Message {
  id: string;
  type: MsgType;
  title: string;
  content: string;
  time: string;
  read: boolean;
  avatar?: string;
}

interface SubscriptionMessage extends Message {}

const MESSAGE_DETAIL_STORAGE_KEY = 'mt_message_detail';

const iconMap: Record<MsgType, string> = {
  system: '🔔',
  order: '🛒',
  promotion: '🏷',
  chat: '💬'
};

const toneMap: Record<MsgType, string> = {
  system: 'blue',
  order: 'green',
  promotion: 'orange',
  chat: 'purple'
};

// 兼容后端可能返回的中文 type / 英文 type
function normalizeType(t: string): MsgType {
  if (t === 'order' || t === '订单') return 'order';
  if (t === 'promotion' || t === '促销' || t === '活动') return 'promotion';
  if (t === 'chat' || t === '聊天' || t === '消息') return 'chat';
  return 'system';
}

function fallbackMessages(): Message[] {
  return mockMessages.map((m) => ({
    id: m.id,
    type: normalizeType(m.type),
    title: m.title,
    content: m.content,
    time: m.time,
    read: !m.unread
  }));
}

export default function MessagesPage() {
  const [allMessages, setAllMessages] = useState<Message[]>([]);
  const [subscriptionMessages] = useState<SubscriptionMessage[]>([]);
  const [subscribedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    if (!isLoggedIn()) {
      setAllMessages([]);
      setLoading(false);
      return;
    }
    const user = getCurrentUser();
    const url = `/api/messages?userId=${encodeURIComponent(user?.id || '')}`;
    setLoading(true);
    try {
      const data = await request<Array<Record<string, unknown>>>(url, { auth: false });
      const list = (Array.isArray(data) ? data : []).map((m) => ({
        id: String(m.id ?? ''),
        type: normalizeType(String(m.type ?? 'system')),
        title: String(m.title ?? ''),
        content: String(m.content ?? ''),
        time: String(m.time ?? ''),
        read: Boolean(m.read ?? false),
        avatar: (m.avatar as string) || undefined
      }));
      setAllMessages(list.length ? list : fallbackMessages());
    } catch {
      setAllMessages(fallbackMessages());
    } finally {
      setLoading(false);
    }
  }, []);

  useDidShow(() => {
    if (!requireLogin()) {
      setAllMessages([]);
      setLoading(false);
      return;
    }
    void fetchMessages();
  });

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  const unreadSubCount = subscriptionMessages.filter((m) => !m.read).length;
  const unreadSysCount = allMessages.filter((m) => !m.read).length;
  const totalUnread = unreadSubCount + unreadSysCount;

  const showChatTodo = () => {
    // TODO: 接入真实客服会话和团购群聊列表后，跳转到 /pages/chat-list/index。
    Taro.showToast({ title: '功能开发中，敬请期待', icon: 'none' });
  };

  const openMessageDetail = (msg: Message) => {
    Taro.setStorageSync(MESSAGE_DETAIL_STORAGE_KEY, msg);
    setAllMessages((prev) => prev.map((item) => (item.id === msg.id ? { ...item, read: true } : item)));
    void request(`/api/messages/${encodeURIComponent(msg.id)}/read`, { method: 'POST', auth: false }).catch(() => {});
    Taro.navigateTo({
      url: `/pages/message-detail/index?id=${encodeURIComponent(msg.id)}`
    }).catch(() => {
      Taro.showToast({ title: '无法打开消息详情', icon: 'none' });
    });
  };

  const renderRow = (msg: Message, onTap?: () => void) => {
    const tone = toneMap[msg.type] || 'blue';
    return (
      <View key={msg.id} className="msg-row" onClick={onTap}>
        {msg.type === 'chat' && msg.avatar ? (
          <View className="msg-row__avatar">
            <Text className="msg-row__avatar-text">{msg.title.slice(0, 1)}</Text>
          </View>
        ) : (
          <View className={`msg-row__icon msg-row__icon--${tone}`}>
            <Text className="msg-row__icon-emoji">{iconMap[msg.type] || '🔔'}</Text>
          </View>
        )}
        <View className="msg-row__body">
          <View className="msg-row__top">
            <View className="msg-row__title-wrap">
              <Text className="msg-row__title">{msg.title}</Text>
              {!msg.read && <View className="msg-row__dot" />}
            </View>
            <Text className="msg-row__time">{msg.time}</Text>
          </View>
          <Text className={`msg-row__desc ${msg.read ? 'is-read' : ''}`}>{msg.content}</Text>
        </View>
        <Text className="msg-row__chevron">›</Text>
      </View>
    );
  };

  return (
    <View className="msg-page">
      <View className="msg-page__header">
        <View className="msg-page__header-inner">
          <View className="msg-page__title-block">
            <Text className="msg-page__title">消息</Text>
            <Text className="msg-page__subtitle">
              {totalUnread > 0 ? `${totalUnread} 条未读消息` : '没有未读消息'}
            </Text>
          </View>
          {subscribedCount > 0 && (
            <View className="msg-page__sub-chip">
              <Text>已订阅 {subscribedCount} 位团长</Text>
            </View>
          )}
          <View
            className="msg-page__sub-chip"
            onClick={showChatTodo}
            style={{ background: '#c43b3b', color: '#fff' }}
          >
            <Text>客服/群聊 ›</Text>
          </View>
        </View>
      </View>

      <ScrollView scrollY className="msg-page__scroll">
        {loading ? (
          <View className="msg-page__loading">
            <Text>加载中…</Text>
          </View>
        ) : (
          <View className="msg-page__list">
            {subscriptionMessages.length > 0 && (
              <View className="msg-section">
                <View className="msg-section__head">
                  <Text className="msg-section__label">订阅通知</Text>
                  {unreadSubCount > 0 && (
                    <View className="msg-section__count">
                      <Text>{unreadSubCount}条未读</Text>
                    </View>
                  )}
                </View>
                {subscriptionMessages.map((m) => renderRow(m, () => openMessageDetail(m)))}
              </View>
            )}

            {subscriptionMessages.length > 0 && allMessages.length > 0 && (
              <View className="msg-section__head msg-section__head--divider">
                <Text className="msg-section__label">系统消息</Text>
              </View>
            )}

            {allMessages.map((m) => renderRow(m, () => openMessageDetail(m)))}

            <View className="msg-page__bottom-spacer" />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
