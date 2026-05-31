import { useMemo, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

type AfterSaleStatus = '处理中' | '退款成功' | '已拒绝' | '待退货';

interface AfterSaleItem {
  id: string;
  orderId: string;
  productName: string;
  productImage: string;
  type: '退款' | '退货退款' | '换货';
  amount: number;
  status: AfterSaleStatus;
  reason: string;
  createdAt: string;
  updatedAt: string;
}

const mockAfterSales: AfterSaleItem[] = [
  {
    id: 'as1',
    orderId: 'o6',
    productName: '挪威三文鱼新鲜整条 约1.2kg',
    productImage: PICTURE_IMAGES.salmon,
    type: '退款',
    amount: 128,
    status: '处理中',
    reason: '收到时有异味',
    createdAt: '2025-01-07',
    updatedAt: '2025-01-08'
  },
  {
    id: 'as2',
    orderId: 'o5',
    productName: '新疆阿克苏冰糖心苹果 5斤装',
    productImage: PICTURE_IMAGES.apples,
    type: '退货退款',
    amount: 34.9,
    status: '退款成功',
    reason: '部分苹果有磕碰',
    createdAt: '2025-01-05',
    updatedAt: '2025-01-07'
  },
  {
    id: 'as3',
    orderId: 'o3',
    productName: '日本宇治抹茶粉 100g',
    productImage: PICTURE_IMAGES.matcha,
    type: '退款',
    amount: 45.9,
    status: '已拒绝',
    reason: '不需要了',
    createdAt: '2025-01-03',
    updatedAt: '2025-01-04'
  }
];

const STATUS_CONF: Record<AfterSaleStatus, { color: string; bg: string; icon: string }> = {
  处理中: { color: '#d97706', bg: '#fffbeb', icon: '⏱' },
  退款成功: { color: '#059669', bg: '#ecfdf5', icon: '✓' },
  已拒绝: { color: '#e11d48', bg: '#fff1f2', icon: '!' },
  待退货: { color: '#2563eb', bg: '#eff6ff', icon: '↻' }
};

const TABS: Array<'全部' | AfterSaleStatus> = ['全部', '处理中', '退款成功', '已拒绝'];

export default function AfterSalePage() {
  const [filter, setFilter] = useState<'全部' | AfterSaleStatus>('全部');

  const filtered = useMemo(
    () =>
      filter === '全部'
        ? mockAfterSales
        : mockAfterSales.filter(a => a.status === filter),
    [filter]
  );

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  const goDetail = (id: string) => {
    Taro.navigateTo({ url: `/pages/after-sale-detail/index?id=${id}` });
  };

  return (
    <View className='as-page'>
      <View className='as-header'>
        <ScrollView scrollX className='as-tabs' showScrollbar={false}>
          <View className='as-tabs__inner'>
            {TABS.map(tab => {
              const count =
                tab === '全部'
                  ? mockAfterSales.length
                  : mockAfterSales.filter(a => a.status === tab).length;
              const active = filter === tab;
              return (
                <View
                  key={tab}
                  className={`as-tab ${active ? 'as-tab--active' : ''}`}
                  onClick={() => setFilter(tab)}
                >
                  <Text className='as-tab__label'>
                    {tab}
                    <Text className='as-tab__count'> ({count})</Text>
                  </Text>
                  {active && <View className='as-tab__indicator' />}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView scrollY className='as-scroll'>
        <View className='as-list'>
          {filtered.map(item => {
            const conf = STATUS_CONF[item.status];
            return (
              <View key={item.id} className='as-card'>
                <View className='as-card__top'>
                  <View className='as-card__thumb'>
                    <Image src={item.productImage} mode='aspectFill' className='as-card__img' />
                  </View>
                  <View className='as-card__main'>
                    <Text className='as-card__name'>{item.productName}</Text>
                    <View className='as-card__meta'>
                      <View className='as-card__type'>
                        <Text>{item.type}</Text>
                      </View>
                      <Text className='as-card__amount'>¥{item.amount}</Text>
                    </View>
                    <Text className='as-card__reason'>原因：{item.reason}</Text>
                  </View>
                </View>

                <View className='as-card__bottom'>
                  <View className='as-card__status' style={{ color: conf.color }}>
                    <Text className='as-card__status-icon' style={{ background: conf.bg, color: conf.color }}>
                      {conf.icon}
                    </Text>
                    <Text className='as-card__status-text'>{item.status}</Text>
                    <Text className='as-card__status-time'> · {item.updatedAt}</Text>
                  </View>
                  <View className='as-card__detail' onClick={() => goDetail(item.id)}>
                    <Text>详情</Text>
                    <Text className='as-card__chevron'>›</Text>
                  </View>
                </View>
              </View>
            );
          })}

          {filtered.length === 0 && (
            <View className='as-empty'>
              <View className='as-empty__icon'>↻</View>
              <Text className='as-empty__text'>暂无售后记录</Text>
            </View>
          )}

          <View className='as-bottom-spacer' />
        </View>
      </ScrollView>
    </View>
  );
}
