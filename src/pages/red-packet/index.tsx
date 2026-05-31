import { useState } from 'react';
import { Text, View, Input, Button } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

type Tab = 'mine' | 'create';

type RedPacketClaim = {
  id: string;
  campaignId: string;
  campaignName?: string;
  amount: number | string;
  expireAt?: string;
  createdAt?: string;
  minOrderAmount?: number | string;
  groupBuyId?: string;
};

export default function RedPacketPage() {
  const router = useRouter();
  const initialTab: Tab = router.params.tab === 'create' ? 'create' : 'mine';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [code, setCode] = useState('');
  const [list, setList] = useState<RedPacketClaim[]>([]);

  const [name, setName] = useState('限时红包');
  const [packetAmount, setPacketAmount] = useState('1');
  const [totalCount, setTotalCount] = useState('100');
  const [minOrder, setMinOrder] = useState('0');
  const [expireHours, setExpireHours] = useState('24');
  const [groupBuyId, setGroupBuyId] = useState(router.params.groupBuyId || '');

  const fetchMine = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) return;
    try {
      const res = await request<{ success: boolean; list: RedPacketClaim[] }>(
        `/api/marketing/red-packets/my?userId=${user.id}`
      );
      setList(Array.isArray(res?.list) ? res.list : []);
    } catch {
      setList([]);
    }
  };

  useDidShow(() => {
    fetchMine();
  });

  const onClaim = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!code.trim()) {
      Taro.showToast({ title: '请输入红包活动ID', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string; amount?: number }>(
        `/api/marketing/red-packets/${code.trim()}/claim`,
        { method: 'POST', data: { userId: user.id } }
      );
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '领取失败', icon: 'none' });
        return;
      }
      Taro.showToast({ title: `领到¥${res.amount}`, icon: 'success' });
      setCode('');
      fetchMine();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '领取失败', icon: 'none' });
    }
  };

  const onCreate = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    const amt = Number(packetAmount);
    const total = Number(totalCount);
    if (!Number.isFinite(amt) || amt <= 0) {
      Taro.showToast({ title: '请输入红包金额', icon: 'none' });
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      Taro.showToast({ title: '请输入红包数量', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string; id?: string }>(
        `/api/marketing/red-packets`,
        {
          method: 'POST',
          data: {
            name: name.trim() || '限时红包',
            creatorUserId: user.id,
            groupBuyId: groupBuyId.trim(),
            packetAmount: amt,
            totalCount: total,
            minOrderAmount: Number(minOrder) || 0,
            expireHours: Number(expireHours) || 24
          }
        }
      );
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '创建失败', icon: 'none' });
        return;
      }
      Taro.setClipboardData({ data: res.id || '' });
      Taro.showModal({
        title: '创建成功',
        content: `活动ID已复制：${res.id}\n分享给好友领取红包`,
        showCancel: false
      });
      setTab('mine');
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '创建失败', icon: 'none' });
    }
  };

  return (
    <View className='red-packet'>
      <View className='red-packet__hero'>
        <Text className='red-packet__hero-title'>🧧 鸣团网红包</Text>
        <Text className='red-packet__hero-sub'>
          领红包抵扣下单，团长可创建活动促单
        </Text>
      </View>

      <View className='red-packet__claim-card'>
        <View className='red-packet__claim-row'>
          <Input
            className='red-packet__claim-input'
            placeholder='输入红包活动ID领取'
            value={code}
            onInput={(e) => setCode(e.detail.value)}
          />
          <Button className='red-packet__claim-btn' onClick={onClaim}>
            领取
          </Button>
        </View>
      </View>

      <View className='red-packet__tabs'>
        <View
          className={`red-packet__tab ${tab === 'mine' ? 'red-packet__tab--active' : ''}`}
          onClick={() => setTab('mine')}
        >
          我的红包
        </View>
        <View
          className={`red-packet__tab ${tab === 'create' ? 'red-packet__tab--active' : ''}`}
          onClick={() => setTab('create')}
        >
          团长创建
        </View>
      </View>

      {tab === 'mine' && (
        <View className='red-packet__list'>
          {list.length === 0 ? (
            <Text className='red-packet__empty'>还没有红包，去领一个吧</Text>
          ) : (
            list.map((it) => (
              <View key={it.id} className='red-packet__item'>
                <View className='red-packet__item-icon'>
                  <Text>🧧</Text>
                </View>
                <View className='red-packet__item-main'>
                  <Text className='red-packet__item-name'>
                    {it.campaignName || '红包'}
                  </Text>
                  <Text className='red-packet__item-meta'>
                    满{Number(it.minOrderAmount || 0).toFixed(0)}可用 ·
                    {(it.expireAt || '').slice(0, 16) || '长期有效'}
                  </Text>
                </View>
                <Text className='red-packet__item-amount'>
                  ¥{Number(it.amount).toFixed(2)}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      {tab === 'create' && (
        <View className='red-packet__create-card'>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>活动名称</Text>
            <Input
              className='red-packet__input'
              value={name}
              placeholder='限时红包'
              onInput={(e) => setName(e.detail.value)}
            />
          </View>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>单个金额(元)</Text>
            <Input
              className='red-packet__input'
              type='digit'
              value={packetAmount}
              onInput={(e) => setPacketAmount(e.detail.value)}
            />
          </View>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>红包数量</Text>
            <Input
              className='red-packet__input'
              type='number'
              value={totalCount}
              onInput={(e) => setTotalCount(e.detail.value)}
            />
          </View>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>最低订单金额</Text>
            <Input
              className='red-packet__input'
              type='digit'
              value={minOrder}
              onInput={(e) => setMinOrder(e.detail.value)}
            />
          </View>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>有效小时数</Text>
            <Input
              className='red-packet__input'
              type='number'
              value={expireHours}
              onInput={(e) => setExpireHours(e.detail.value)}
            />
          </View>
          <View className='red-packet__field'>
            <Text className='red-packet__label'>关联团购ID(可空)</Text>
            <Input
              className='red-packet__input'
              value={groupBuyId}
              onInput={(e) => setGroupBuyId(e.detail.value)}
            />
          </View>
          <Button className='red-packet__create-btn' onClick={onCreate}>
            创建红包活动
          </Button>
        </View>
      )}
    </View>
  );
}
