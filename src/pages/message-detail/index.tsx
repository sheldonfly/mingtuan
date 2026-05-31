import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request, safeRequest } from '@/lib/api';
import './index.scss';

type MsgType = 'system' | 'order' | 'promotion' | 'chat';

interface MessageDetail {
  id: string;
  type: MsgType;
  title: string;
  content: string;
  time: string;
  read?: boolean;
}

const MESSAGE_DETAIL_STORAGE_KEY = 'mt_message_detail';

const iconMap: Record<MsgType, string> = {
  system: '🔔',
  order: '🛒',
  promotion: '🏷',
  chat: '💬'
};

const typeLabelMap: Record<MsgType, string> = {
  system: '系统消息',
  order: '订单通知',
  promotion: '活动通知',
  chat: '会话消息'
};

function normalizeType(t: string): MsgType {
  if (t === 'order' || t === '订单') return 'order';
  if (t === 'promotion' || t === '促销' || t === '活动') return 'promotion';
  if (t === 'chat' || t === '聊天' || t === '消息') return 'chat';
  return 'system';
}

function normalizeMessage(value: unknown): MessageDetail | null {
  const row = value as Record<string, unknown> | null;
  if (!row || !row.id) return null;
  return {
    id: String(row.id),
    type: normalizeType(String(row.type || 'system')),
    title: String(row.title || '消息'),
    content: String(row.content || ''),
    time: String(row.time || row.createdAt || row.created_at || ''),
    read: Boolean(row.read)
  };
}

export default function MessageDetailPage() {
  const router = useRouter();
  const id = String(router.params.id || '');
  const [message, setMessage] = useState<MessageDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMessage = useCallback(async () => {
    setLoading(true);
    const cached = normalizeMessage(Taro.getStorageSync(MESSAGE_DETAIL_STORAGE_KEY));
    if (cached && (!id || cached.id === id)) {
      setMessage(cached);
      setLoading(false);
      return;
    }
    if (!id) {
      setLoading(false);
      return;
    }
    const data = await safeRequest<Record<string, unknown>>(`/api/messages/${encodeURIComponent(id)}`, { auth: false });
    const remote = normalizeMessage(data);
    if (remote) {
      setMessage(remote);
      Taro.setStorageSync(MESSAGE_DETAIL_STORAGE_KEY, remote);
    } else {
      setMessage(null);
    }
    setLoading(false);
  }, [id]);

  useDidShow(() => {
    void loadMessage();
    if (id) void request(`/api/messages/${encodeURIComponent(id)}/read`, { method: 'POST', auth: false }).catch(() => {});
  });

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/messages/index' }));
  };

  if (loading && !message) {
    return (
      <View className="md-page">
        <View className="md-loading">
          <Text>加载中...</Text>
        </View>
      </View>
    );
  }

  if (!message) {
    return (
      <View className="md-page">
        <View className="md-empty">
          <Text className="md-empty__icon">🔔</Text>
          <Text className="md-empty__title">消息不存在</Text>
          <Text className="md-empty__desc">该消息可能已被删除或暂时无法查看</Text>
          <View className="md-empty__btn" onClick={goBack}>
            <Text>返回消息列表</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View className="md-page">
      <ScrollView scrollY className="md-scroll">
        <View className="md-card">
          <View className={`md-icon md-icon--${message.type}`}>
            <Text className="md-icon__text">{iconMap[message.type] || '🔔'}</Text>
          </View>
          <Text className="md-title">{message.title}</Text>
          <View className="md-meta">
            <Text className="md-meta__tag">{typeLabelMap[message.type]}</Text>
            {!!message.time && <Text className="md-meta__time">{message.time}</Text>}
          </View>
          <View className="md-divider" />
          <Text className="md-content">{message.content || '暂无消息内容'}</Text>
        </View>
        <View className="md-bottom" />
      </ScrollView>
    </View>
  );
}
