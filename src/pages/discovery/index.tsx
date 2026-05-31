import { useState } from 'react';
import { Text, View, ScrollView, Button } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { go } from '@/components/page-shell';
import './index.scss';

type Tab = 'group' | 'merchant';
type Sort = 'hot' | 'latest' | 'ending' | 'price';

const SORT_OPTIONS: { key: Sort; label: string }[] = [
  { key: 'hot', label: '热门' },
  { key: 'latest', label: '最新' },
  { key: 'ending', label: '即将截止' },
  { key: 'price', label: '低价' }
];

type GroupBuy = {
  id: string;
  title: string;
  productName?: string;
  groupPrice: number | string;
  originalPrice: number | string;
  currentSize: number;
  minGroupSize: number;
  status: string;
  leaderId?: string;
  leaderName?: string;
  leaderNickname?: string;
  expireAt?: string;
};

type Merchant = {
  merchantUserId: string;
  nickname?: string;
  avatar?: string;
  activeCount: number;
};

export default function DiscoveryPage() {
  const [tab, setTab] = useState<Tab>('group');
  const [sort, setSort] = useState<Sort>('hot');
  const [list, setList] = useState<GroupBuy[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);

  const fetchGroups = async (s: Sort) => {
    try {
      const res = await request<{ success: boolean; list: GroupBuy[] }>(
        `/api/discovery/group-buys?sort=${s}&limit=30`,
        { auth: false }
      );
      setList(Array.isArray(res?.list) ? res.list : []);
    } catch {
      setList([]);
    }
  };

  const fetchMerchants = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      setMerchants([]);
      return;
    }
    try {
      const res = await request<{ success: boolean; list: Merchant[] }>(
        `/api/discovery/merchants/followed?userId=${user.id}`
      );
      setMerchants(Array.isArray(res?.list) ? res.list : []);
    } catch {
      setMerchants([]);
    }
  };

  useDidShow(() => {
    if (tab === 'group') fetchGroups(sort);
    else fetchMerchants();
  });

  const switchTab = (t: Tab) => {
    setTab(t);
    if (t === 'group') fetchGroups(sort);
    else fetchMerchants();
  };

  const switchSort = (s: Sort) => {
    setSort(s);
    fetchGroups(s);
  };

  return (
    <View className='discovery'>
      <View className='discovery__tabs'>
        <View
          className={`discovery__tab ${tab === 'group' ? 'discovery__tab--active' : ''}`}
          onClick={() => switchTab('group')}
        >
          团购广场
        </View>
        <View
          className={`discovery__tab ${tab === 'merchant' ? 'discovery__tab--active' : ''}`}
          onClick={() => switchTab('merchant')}
        >
          关注团长
        </View>
      </View>

      {tab === 'group' && (
        <ScrollView className='discovery__sort' scrollX>
          {SORT_OPTIONS.map((s) => (
            <View
              key={s.key}
              className={`discovery__sort-pill ${
                sort === s.key ? 'discovery__sort-pill--active' : ''
              }`}
              onClick={() => switchSort(s.key)}
            >
              {s.label}
            </View>
          ))}
        </ScrollView>
      )}

      <View className='discovery__list'>
        {tab === 'group' && (
          list.length === 0 ? (
            <Text className='discovery__empty'>暂无团购</Text>
          ) : (
            list.map((g) => (
              <View
                key={g.id}
                className='discovery__card'
                onClick={() => go(`/pages/group-detail/index?id=${g.id}`)}
              >
                <View className='discovery__img'>
                  <Text>{(g.productName || g.title || '团').slice(0, 1)}</Text>
                </View>
                <View className='discovery__main'>
                  <Text className='discovery__title'>{g.title || g.productName}</Text>
                  <Text className='discovery__leader'>
                    团长：{g.leaderNickname || g.leaderName || '匿名'}
                  </Text>
                  <View className='discovery__price-row'>
                    <Text className='discovery__price'>
                      ¥{Number(g.groupPrice).toFixed(2)}
                    </Text>
                    <Text className='discovery__original'>
                      ¥{Number(g.originalPrice).toFixed(2)}
                    </Text>
                  </View>
                  <View className='discovery__meta'>
                    <Text>已拼{g.currentSize}人</Text>
                    <Text>{(g.expireAt || '').slice(5, 16)}截止</Text>
                  </View>
                </View>
              </View>
            ))
          )
        )}

        {tab === 'merchant' && (
          merchants.length === 0 ? (
            <Text className='discovery__empty'>还没有关注的团长</Text>
          ) : (
            merchants.map((m) => (
              <View
                key={m.merchantUserId}
                className='discovery__merchant'
                onClick={() => go(`/pages/merchant-home/index?id=${m.merchantUserId}`)}
              >
                <View className='discovery__avatar'>
                  <Text>{(m.nickname || '团').slice(0, 1)}</Text>
                </View>
                <View className='discovery__merchant-main'>
                  <Text className='discovery__merchant-name'>
                    {m.nickname || '匿名团长'}
                  </Text>
                  <Text className='discovery__merchant-meta'>
                    进行中{m.activeCount}个团购
                  </Text>
                </View>
                <Button className='discovery__follow-btn discovery__follow-btn--followed'>
                  已关注
                </Button>
              </View>
            ))
          )
        )}
      </View>
    </View>
  );
}
