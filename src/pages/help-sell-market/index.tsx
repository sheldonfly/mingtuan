import { useState, useEffect } from 'react';
import { Text, View, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { go, MockImage } from '@/components/page-shell';
import type { HelpSellConfig } from '@/lib/types';
import './index.scss';

type SortKey = 'latest' | 'commission' | 'sales';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '最新上架' },
  { key: 'commission', label: '佣金最高' },
  { key: 'sales', label: '销量最好' }
];

function formatCommission(c: HelpSellConfig): string {
  if (c.commissionType === 'percent') {
    return `佣金 ${(Number(c.commissionRate) * 100).toFixed(0)}%`;
  }
  if (c.commissionType === 'free_price') {
    return `自由定价 · 底价¥${Number(c.minPrice).toFixed(2)}`;
  }
  return `佣金 ¥${Number(c.commissionAmount).toFixed(2)}/单`;
}

export default function HelpSellMarketPage() {
  const [list, setList] = useState<HelpSellConfig[]>([]);
  const [sort, setSort] = useState<SortKey>('latest');
  const [loading, setLoading] = useState(false);

  const fetchList = async (sortKey: SortKey) => {
    setLoading(true);
    try {
      const data = await request<{ success: boolean; list: HelpSellConfig[] }>(
        `/api/help-sell/market?sort=${sortKey}`,
        { auth: false }
      );
      setList(Array.isArray(data?.list) ? data.list : []);
    } catch {
      setList([]);
    }
    setLoading(false);
  };

  useDidShow(() => {
    fetchList(sort);
  });

  useEffect(() => {
    fetchList(sort);
  }, [sort]);

  return (
    <View className='help-sell-market'>
      <View className='help-sell-market__header'>
        <Text className='help-sell-market__title'>帮卖广场</Text>
        <Text className='help-sell-market__subtitle'>0成本上货 · 卖出有佣金</Text>
      </View>

      <ScrollView className='help-sell-market__sort' scrollX showScrollbar={false}>
        {SORT_OPTIONS.map(opt => (
          <View
            key={opt.key}
            className={`help-sell-market__sort-item ${sort === opt.key ? 'help-sell-market__sort-item--active' : ''}`}
            onClick={() => setSort(opt.key)}
          >
            <Text>{opt.label}</Text>
          </View>
        ))}
      </ScrollView>

      <View className='help-sell-market__list'>
        {loading && list.length === 0 && (
          <View className='help-sell-market__empty'>加载中...</View>
        )}
        {!loading && list.length === 0 && (
          <View className='help-sell-market__empty'>暂无可帮卖团购</View>
        )}
        {list.map(item => (
          <View
            key={item.id}
            className='hs-card'
            onClick={() => go(`/pages/help-sell-detail/index?configId=${item.id}`)}
          >
            <View className='hs-card__cover'>
              <MockImage label={item.productName || item.title || '精选'} size='medium' />
            </View>
            <View className='hs-card__body'>
              <Text className='hs-card__title'>{item.title || item.productName || '团购商品'}</Text>
              <View className='hs-card__price-row'>
                <Text className='hs-card__price'>¥{Number(item.groupPrice || 0).toFixed(2)}</Text>
              </View>
              <Text className='hs-card__commission'>{formatCommission(item)}</Text>
              <View className='hs-card__action'>
                <Text className='hs-card__sellers'>
                  {item.currentSellers}/{item.maxSellers > 0 ? item.maxSellers : '不限'} 人帮卖
                </Text>
                <Text className='hs-card__btn'>立即帮卖</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
