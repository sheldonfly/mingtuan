import { useEffect, useState, useCallback } from 'react';
import Taro, { useRouter } from '@tarojs/taro';
import { Text, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface LotteryConfig {
  id: string;
  groupBuyId: string;
  prizeCount: number;
  prizeDescription: string;
  drawTime: string;
  drawMethod: string;
  status: string;
  winners?: string;
}

interface LotteryEntry {
  id: string;
  lotteryId: string;
  userId: string;
  userName?: string;
  userAvatar?: string;
  isWinner?: number | boolean;
  createdAt?: string;
}

const COLORS = ['#f97316', '#8b5cf6', '#06b6d4', '#10b981', '#ef4444', '#3b82f6'];

export default function LotteryDetailPage() {
  const router = useRouter();
  const groupBuyId = String(router.params.id || '');
  const [config, setConfig] = useState<LotteryConfig | null>(null);
  const [entries, setEntries] = useState<LotteryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [groupOwnerId, setGroupOwnerId] = useState<string>('');
  const user = getCurrentUser();

  const loadData = useCallback(async () => {
    if (!groupBuyId) return;
    setLoading(true);
    try {
      const data = await request<{ success: boolean; config?: LotteryConfig; entries?: LotteryEntry[] }>(
        `/api/group-buys/${encodeURIComponent(groupBuyId)}/lottery`,
        { auth: false }
      );
      if (data?.success && data.config) {
        setConfig(data.config);
        setEntries(Array.isArray(data.entries) ? data.entries : []);
      }
    } catch {
      setConfig(null);
    }
    try {
      const gb = await request<{ success?: boolean; data?: any } | any>(
        `/api/group-buys/${encodeURIComponent(groupBuyId)}`,
        { auth: false }
      );
      const owner = gb?.data?.publisherUserId || gb?.publisherUserId || gb?.data?.ownerUserId || gb?.ownerUserId;
      if (owner) setGroupOwnerId(String(owner));
    } catch {}
    setLoading(false);
  }, [groupBuyId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const isOwner = !!user?.id && !!groupOwnerId && String(user.id) === groupOwnerId;
  const myEntry = entries.find((e) => String(e.userId) === String(user?.id));
  const isDrawn = config?.status === 'drawn';
  const winnersList = (() => {
    try {
      return config?.winners ? (JSON.parse(config.winners) as string[]) : [];
    } catch {
      return [];
    }
  })();

  const onEnter = async () => {
    if (!user?.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600);
      return;
    }
    if (!config) return;
    setSubmitting(true);
    try {
      const data = await request<{ success: boolean; message?: string }>(
        `/api/group-buys/lottery/${encodeURIComponent(config.id)}/enter`,
        { method: 'POST', data: { userId: user.id } }
      );
      if (data?.success) {
        Taro.showToast({ title: '已参与', icon: 'success' });
        void loadData();
      } else {
        Taro.showToast({ title: data?.message || '参与失败', icon: 'none' });
      }
    } catch {
      Taro.showToast({ title: '参与失败', icon: 'none' });
    } finally {
      setSubmitting(false);
    }
  };

  const onDraw = async () => {
    if (!groupBuyId) return;
    Taro.showModal({
      title: '确认开奖',
      content: '开奖后无法撤销，确认立即开奖？',
      success: async (res) => {
        if (!res.confirm) return;
        setSubmitting(true);
        try {
          const data = await request<{ success: boolean; message?: string }>(
            `/api/group-buys/${encodeURIComponent(groupBuyId)}/draw`,
            { method: 'POST', data: {} }
          );
          if (data?.success) {
            Taro.showToast({ title: '开奖成功', icon: 'success' });
            void loadData();
          } else {
            Taro.showToast({ title: data?.message || '开奖失败', icon: 'none' });
          }
        } catch {
          Taro.showToast({ title: '开奖失败', icon: 'none' });
        } finally {
          setSubmitting(false);
        }
      }
    });
  };

  if (loading) {
    return (
      <View className='ld-page'>
        <View className='ld-empty'>加载中…</View>
      </View>
    );
  }

  if (!config) {
    return (
      <View className='ld-page'>
        <View className='ld-empty'>暂无抽奖配置</View>
      </View>
    );
  }

  return (
    <View className='ld-page'>
      <View className='ld-hero'>
        <View className='ld-hero__icon'><Text>🎁</Text></View>
        <Text className='ld-hero__title'>{config.prizeDescription || '抽奖团购'}</Text>
        <Text className='ld-hero__desc'>开奖时间：{config.drawTime || '待定'}</Text>
        <View className='ld-hero__meta'>
          <View className='item'>
            <Text className='num'>{config.prizeCount}</Text>
            <Text className='label'>中奖名额</Text>
          </View>
          <View className='item'>
            <Text className='num'>{entries.length}</Text>
            <Text className='label'>已参与</Text>
          </View>
          <View className='item'>
            <Text className='num'>{config.drawMethod === 'random' ? '随机' : '手动'}</Text>
            <Text className='label'>开奖方式</Text>
          </View>
        </View>
      </View>

      <View className={`ld-status ${isDrawn ? 'is-drawn' : 'is-pending'}`}>
        <Text className='pill'>{isDrawn ? '已开奖' : '进行中'}</Text>
        <Text>
          {isDrawn
            ? `恭喜 ${winnersList.length} 位中奖者，请关注后续通知`
            : myEntry
              ? '您已参与，请等待开奖'
              : '点击下方按钮立即参与抽奖'}
        </Text>
      </View>

      <View className='ld-card'>
        <View className='ld-card__head'>
          <Text className='title'>参与列表</Text>
          <Text className='count'>{entries.length} 人</Text>
        </View>
        {entries.length === 0 ? (
          <View className='ld-empty'>暂无人参与</View>
        ) : (
          <View className='ld-entry-list'>
            {entries.map((e, i) => {
              const isWin = isDrawn && (e.isWinner === 1 || e.isWinner === true);
              return (
                <View className='row' key={e.id || i}>
                  <View className='avatar' style={{ background: COLORS[i % COLORS.length] }}>
                    <Text>{(e.userName || '用').slice(0, 1)}</Text>
                  </View>
                  <View className='info'>
                    <Text className='name'>{e.userName || `用户${String(e.userId).slice(-4)}`}</Text>
                    <Text className='time'>{e.createdAt || ''}</Text>
                  </View>
                  {isWin && <Text className='winner-tag'>🏆 中奖</Text>}
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View className='ld-action-bar'>
        {isOwner && !isDrawn && (
          <View className={`btn ghost`} onClick={() => !submitting && onDraw()}>
            <Text>立即开奖</Text>
          </View>
        )}
        {!isDrawn && (
          <View
            className={`btn ${myEntry ? 'disabled' : 'primary'}`}
            onClick={() => !myEntry && !submitting && onEnter()}
          >
            <Text>{myEntry ? '已参与' : '立即参与'}</Text>
          </View>
        )}
        {isDrawn && (
          <View className='btn primary' onClick={() => Taro.navigateBack()}>
            <Text>返回</Text>
          </View>
        )}
      </View>
    </View>
  );
}
