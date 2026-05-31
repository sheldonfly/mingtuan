import { useEffect, useMemo, useState } from 'react';
import { Image, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { isLoggedIn, requireLogin } from '@/lib/auth-guard';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface OrderItem {
  id: string;
  orderNo: string;
  product: { name: string; image: string; price: number };
  quantity: number;
  totalAmount: number;
  status: string;
  createdAt: string;
}

const STATUS_TABS = ['全部', '待支付', '发货', '售后'];
const STATUS_MAP: Record<string, string> = { 待支付: '待付款', 发货: '待发货', 售后: '售后中' };

const STATUS_STYLE: Record<string, { text: string; bg: string }> = {
  待付款: { text: '#ea580c', bg: '#fff7ed' },
  待发货: { text: '#2563eb', bg: '#eff6ff' },
  已发货: { text: '#059669', bg: '#ecfdf5' },
  待收货: { text: '#7c3aed', bg: '#f5f3ff' },
  已完成: { text: '#059669', bg: '#ecfdf5' },
  已取消: { text: '#6b7280', bg: '#f9fafb' },
  售后中: { text: '#ef4444', bg: '#fef2f2' }
};

function normalizeOrder(item: unknown, index: number): OrderItem {
  const row = (item || {}) as Record<string, any>;
  const product = (row.product || {}) as Record<string, any>;
  const id = String(row.id || row.orderId || `order-${index}`);
  const quantity = Number(row.quantity || product.quantity || 1);
  const productPrice = Number(row.productPrice || product.price || 0);
  const totalAmount = Number(row.totalAmount || row.payAmount || productPrice * quantity || 0);
  return {
    id,
    orderNo: String(row.orderNo || row.order_no || id),
    product: {
      name: String(product.name || row.productName || '未命名商品'),
      image: resolveImage(String(product.image || row.productImage || '')),
      price: productPrice
    },
    quantity,
    totalAmount,
    status: String(row.status || '待付款'),
    createdAt: String(row.createdAt || row.created_at || row.date || '')
  };
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState('全部');
  const [allOrders, setAllOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchOrders = async () => {
    if (!isLoggedIn()) {
      setAllOrders([]);
      setLoading(false);
      return;
    }
    const user = getCurrentUser();
    setLoading(true);
    try {
      const data = await request<unknown[]>(`/api/orders?userId=${user?.id}`, { auth: false });
      setAllOrders(Array.isArray(data) ? data.map(normalizeOrder) : []);
    } catch {
      setAllOrders([]);
      Taro.showToast({ title: '订单加载失败', icon: 'none' });
    }
    setLoading(false);
  };

  useEffect(() => { fetchOrders(); }, []);
  useDidShow(() => {
    if (!requireLogin()) {
      setAllOrders([]);
      setLoading(false);
      return;
    }
    fetchOrders();
  });

  const filteredOrders = useMemo(() => {
    const mappedStatus = STATUS_MAP[activeTab];
    return allOrders.filter(o => {
      const matchTab = activeTab === '全部' || o.status === mappedStatus;
      const matchSearch = !searchQuery || (o.product?.name || '').toLowerCase().includes(searchQuery.toLowerCase());
      return matchTab && matchSearch;
    });
  }, [allOrders, activeTab, searchQuery]);

  return (
    <View className='ord-page'>
      <View className='ord-header'>
        {/* Search */}
        <View className='ord-search'>
          <Text className='ord-search__icon'>🔍</Text>
          <Input
            className='ord-search__input'
            placeholder='搜索商品名'
            value={searchQuery}
            onInput={e => setSearchQuery(e.detail.value)}
          />
          {searchQuery.length > 0 && (
            <View className='ord-search__clear' onClick={() => setSearchQuery('')}><Text>✕</Text></View>
          )}
        </View>

        {/* Tabs */}
        <View className='ord-tabs'>
          {STATUS_TABS.map(tab => (
            <View
              key={tab}
              className='ord-tab'
              onClick={() => setActiveTab(tab)}
            >
              <Text className={`ord-tab__text ${activeTab === tab ? 'ord-tab__text--active' : ''}`}>{tab}</Text>
              {activeTab === tab && <View className='ord-tab__indicator' />}
            </View>
          ))}
        </View>
      </View>

      <ScrollView scrollY className='ord-scroll'>
        {loading ? (
          <View className='ord-skeletons'>
            {[1, 2, 3].map(i => <View key={i} className='ord-skeleton' />)}
          </View>
        ) : filteredOrders.length === 0 ? (
          <View className='ord-empty'>
            <Text className='ord-empty__icon'>📋</Text>
            <Text className='ord-empty__text'>暂无订单</Text>
          </View>
        ) : (
          <View className='ord-list'>
            {filteredOrders.map(order => {
              const style = STATUS_STYLE[order.status] || { text: '#6b7280', bg: '#f9fafb' };
              return (
                <View
                  key={order.id}
                  className='ord-card'
                  onClick={() => Taro.navigateTo({ url: `/pages/order-detail/index?id=${order.id}` })}
                >
                  <View className='ord-card__head'>
                    <Text className='ord-card__no'>订单号：{order.orderNo}</Text>
                    <View className='ord-card__status' style={{ color: style.text, background: style.bg }}>
                      <Text>{order.status}</Text>
                    </View>
                  </View>
                  <View className='ord-card__body'>
                    <Image className='ord-card__img' src={order.product.image} mode='aspectFill' />
                    <View className='ord-card__info'>
                      <Text className='ord-card__name'>{order.product.name}</Text>
                      <Text className='ord-card__meta'>×{order.quantity} · {(order.createdAt || '刚刚').slice(0, 10)}</Text>
                    </View>
                    <Text className='ord-card__price'>¥{order.totalAmount.toFixed(2)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        <View className='ord-spacer' />
      </ScrollView>
    </View>
  );
}
