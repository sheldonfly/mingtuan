import { useState } from 'react';
import { Text, View, Input, Button } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

type BargainActivity = {
  id: string;
  productId: string;
  productName?: string;
  initiatorUserId: string;
  originalPrice: number | string;
  floorPrice: number | string;
  currentPrice: number | string;
  helpersCount: number;
  maxHelpers: number;
  status: string;
  expireAt?: string;
};

type BargainRecord = {
  id: string;
  helperUserId: string;
  helperName?: string;
  cutAmount: number | string;
  currentPrice: number | string;
  isInitiator: number;
  createdAt?: string;
};

export default function BargainPage() {
  const router = useRouter();
  const id = router.params.id || '';
  const productId = router.params.productId || '';

  const [activity, setActivity] = useState<BargainActivity | null>(null);
  const [records, setRecords] = useState<BargainRecord[]>([]);

  const [originalPrice, setOriginalPrice] = useState('99');
  const [floorPrice, setFloorPrice] = useState('1');
  const [maxHelpers, setMaxHelpers] = useState('10');
  const [expireHours, setExpireHours] = useState('48');

  const fetchDetail = async () => {
    if (!id) return;
    try {
      const res = await request<{
        success: boolean;
        activity: BargainActivity;
        records: BargainRecord[];
      }>(`/api/marketing/bargain/${id}`, { auth: false });
      if (res?.success) {
        setActivity(res.activity);
        setRecords(Array.isArray(res.records) ? res.records : []);
      }
    } catch {
      setActivity(null);
    }
  };

  useDidShow(() => {
    fetchDetail();
  });

  const onCreate = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!productId) {
      Taro.showToast({ title: '缺少商品', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string; id?: string }>(
        `/api/marketing/bargain`,
        {
          method: 'POST',
          data: {
            productId,
            initiatorUserId: user.id,
            originalPrice: Number(originalPrice) || 0,
            floorPrice: Number(floorPrice) || 0,
            maxHelpers: Number(maxHelpers) || 10,
            expireHours: Number(expireHours) || 48
          }
        }
      );
      if (!res?.success || !res.id) {
        Taro.showToast({ title: res?.message || '创建失败', icon: 'none' });
        return;
      }
      Taro.redirectTo({ url: `/pages/bargain/index?id=${res.id}` });
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '创建失败', icon: 'none' });
    }
  };

  const onHelp = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!activity) return;
    if (activity.initiatorUserId === user.id) {
      Taro.showToast({ title: '不能给自己助力', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string; cutAmount?: number }>(
        `/api/marketing/bargain/${activity.id}/help`,
        {
          method: 'POST',
          data: { helperUserId: user.id, helperName: user.nickname || '好友' }
        }
      );
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '助力失败', icon: 'none' });
        return;
      }
      Taro.showToast({ title: `砍掉¥${res.cutAmount}`, icon: 'success' });
      fetchDetail();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '助力失败', icon: 'none' });
    }
  };

  const onShare = () => {
    if (!activity) return;
    const link = `/pages/bargain/index?id=${activity.id}`;
    Taro.setClipboardData({ data: link });
    Taro.showModal({
      title: '邀请好友助力',
      content: `链接已复制：${link}\n粘贴给好友打开即可助力`,
      showCancel: false
    });
  };

  if (!id) {
    return (
      <View className='bargain'>
        <View className='bargain__create'>
          <Text className='bargain__title'>发起助力低价购</Text>
          <View className='bargain__field'>
            <Text className='bargain__label'>原价(元)</Text>
            <Input
              className='bargain__input'
              type='digit'
              value={originalPrice}
              onInput={(e) => setOriginalPrice(e.detail.value)}
            />
          </View>
          <View className='bargain__field'>
            <Text className='bargain__label'>底价(元)</Text>
            <Input
              className='bargain__input'
              type='digit'
              value={floorPrice}
              onInput={(e) => setFloorPrice(e.detail.value)}
            />
          </View>
          <View className='bargain__field'>
            <Text className='bargain__label'>最多助力人数</Text>
            <Input
              className='bargain__input'
              type='number'
              value={maxHelpers}
              onInput={(e) => setMaxHelpers(e.detail.value)}
            />
          </View>
          <View className='bargain__field'>
            <Text className='bargain__label'>有效小时数</Text>
            <Input
              className='bargain__input'
              type='number'
              value={expireHours}
              onInput={(e) => setExpireHours(e.detail.value)}
            />
          </View>
          <Button className='bargain__btn' onClick={onCreate}>
            发起助力
          </Button>
        </View>
      </View>
    );
  }

  if (!activity) {
    return (
      <View className='bargain'>
        <Text className='bargain__empty'>加载中...</Text>
      </View>
    );
  }

  const cur = Number(activity.currentPrice);
  const ori = Number(activity.originalPrice);
  const floor = Number(activity.floorPrice);
  const total = ori - floor;
  const cut = ori - cur;
  const percent = total > 0 ? Math.min(100, Math.round((cut / total) * 100)) : 0;
  const reached = activity.status === 'reached' || cur <= floor;

  return (
    <View className='bargain'>
      <View className='bargain__hero'>
        <Text className='bargain__product-name'>
          {activity.productName || '助力低价购'}
        </Text>
        <View className='bargain__price-row'>
          <Text className='bargain__current'>¥{cur.toFixed(2)}</Text>
          <Text className='bargain__floor'>
            原价¥{ori.toFixed(2)} · 底价¥{floor.toFixed(2)}
          </Text>
        </View>
      </View>

      <View className='bargain__progress-card'>
        <View className='bargain__progress-meta'>
          <Text>已砍 ¥{cut.toFixed(2)}</Text>
          <Text>
            {activity.helpersCount}/{activity.maxHelpers}人助力
          </Text>
        </View>
        <View className='bargain__progress-bar'>
          <View
            className='bargain__progress-fill'
            style={{ width: `${percent}%` }}
          />
        </View>
        <Text className='bargain__progress-status'>
          {reached ? '🎉 已砍至底价，可下单购买' : `还差¥${(cur - floor).toFixed(2)}到底价`}
        </Text>
      </View>

      <View className='bargain__actions'>
        <Button className='bargain__action bargain__action--share' onClick={onShare}>
          邀请好友助力
        </Button>
        <Button
          className='bargain__action bargain__action--primary'
          onClick={onHelp}
          disabled={reached}
        >
          {reached ? '已到底价' : '帮Ta砍一刀'}
        </Button>
      </View>

      <View className='bargain__records-card'>
        <Text className='bargain__title'>助力记录</Text>
        {records.length === 0 ? (
          <Text className='bargain__empty'>还没有人助力</Text>
        ) : (
          records.map((r) => (
            <View key={r.id} className='bargain__record'>
              <View className='bargain__avatar'>
                <Text>{(r.helperName || '友').slice(0, 1)}</Text>
              </View>
              <View className='bargain__record-main'>
                <Text className='bargain__record-name'>
                  {r.isInitiator ? '我（发起）' : r.helperName || '好友'}
                </Text>
                <Text className='bargain__record-time'>
                  {(r.createdAt || '').slice(0, 16)}
                </Text>
              </View>
              <Text className='bargain__record-cut'>
                {r.isInitiator
                  ? '发起助力'
                  : `-¥${Number(r.cutAmount).toFixed(2)}`}
              </Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}
