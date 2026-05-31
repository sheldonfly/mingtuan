import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import './index.scss';

interface AdminOrder {
  id: string;
  orderNo: string;
  date: string;
  productName: string;
  quantity: number;
  totalAmount: number;
  status: string;
  customerName: string;
}

const STATUS_TABS = ['全部', '待付款', '待发货', '待收货', '已完成', '已取消', '售后中'];

const STATUS_STYLE: Record<string, { text: string; bg: string }> = {
  待付款: { text: '#ea580c', bg: '#fff7ed' },
  待发货: { text: '#2563eb', bg: '#eff6ff' },
  待收货: { text: '#7c3aed', bg: '#f5f3ff' },
  已完成: { text: '#059669', bg: '#ecfdf5' },
  已取消: { text: '#6b7280', bg: '#f9fafb' },
  售后中: { text: '#ef4444', bg: '#fef2f2' }
};

const MOCK_ORDERS: AdminOrder[] = [
  { id: '1', orderNo: 'ORD20250108001', date: '2025-01-08', productName: '丹东99草莓 1盒装', quantity: 2, totalAmount: 99.8, status: '待发货', customerName: '李小明' },
  { id: '2', orderNo: 'ORD20250108002', date: '2025-01-08', productName: '手工欧包 全麦酸种', quantity: 1, totalAmount: 38.0, status: '已完成', customerName: '王小红' },
  { id: '3', orderNo: 'ORD20250107003', date: '2025-01-07', productName: '挪威三文鱼 1.2kg', quantity: 1, totalAmount: 128.0, status: '待收货', customerName: '张小华' },
  { id: '4', orderNo: 'ORD20250107004', date: '2025-01-07', productName: '日本宇治抹茶粉', quantity: 3, totalAmount: 137.7, status: '已取消', customerName: '陈小强' },
  { id: '5', orderNo: 'ORD20250106005', date: '2025-01-06', productName: '新疆冰糖心苹果 5斤', quantity: 2, totalAmount: 69.8, status: '售后中', customerName: '刘小丽' },
];

export default function AdminOrdersPage() {
  const [activeTab, setActiveTab] = useState('全部');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchOrders = useCallback(async (status: string, currentPage: number) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(currentPage), limit: '20' });
      if (status !== '全部') qs.set('status', status);
      const data = await request<{ orders?: AdminOrder[]; list?: AdminOrder[]; pagination?: { totalPages: number; page: number }; totalPages?: number }>(`/api/admin/orders?${qs.toString()}`, { auth: false });
      if (data) {
        setOrders(data.orders || data.list || []);
        setTotalPages(data.pagination?.totalPages || data.totalPages || 1);
        setPage(data.pagination?.page || currentPage);
      } else {
        const filtered = status === '全部' ? MOCK_ORDERS : MOCK_ORDERS.filter(o => o.status === status);
        setOrders(filtered);
        setTotalPages(1);
      }
    } catch {
      const filtered = status === '全部' ? MOCK_ORDERS : MOCK_ORDERS.filter(o => o.status === status);
      setOrders(filtered);
      setTotalPages(1);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchOrders(activeTab, 1);
  }, [activeTab, fetchOrders]);

  return (
    <View className='ao-page'>
      {/* Header */}

      {/* Tabs */}
      <ScrollView scrollX className='ao-tabs'>
        {STATUS_TABS.map(tab => (
          <View
            key={tab}
            className={`ao-tab ${activeTab === tab ? 'ao-tab--active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            <Text className='ao-tab__text'>{tab}</Text>
            {activeTab === tab && <View className='ao-tab__indicator' />}
          </View>
        ))}
      </ScrollView>

      {/* List */}
      <ScrollView scrollY className='ao-scroll'>
        {loading ? (
          <View className='ao-skeletons'>
            {[1, 2, 3, 4].map(i => <View key={i} className='ao-skeleton' />)}
          </View>
        ) : orders.length === 0 ? (
          <View className='ao-empty'>
            <Text className='ao-empty__icon'>📋</Text>
            <Text className='ao-empty__text'>暂无订单数据</Text>
          </View>
        ) : (
          <View className='ao-list'>
            {orders.map(order => {
              const style = STATUS_STYLE[order.status] || { text: '#6b7280', bg: '#f9fafb' };
              return (
                <View key={order.id} className='ao-card'>
                  <View className='ao-card__head'>
                    <View>
                      <Text className='ao-card__no'>{order.orderNo}</Text>
                      <Text className='ao-card__date'>{order.date}</Text>
                    </View>
                    <View className='ao-card__status' style={{ color: style.text, background: style.bg }}>
                      <Text>{order.status}</Text>
                    </View>
                  </View>
                  <View className='ao-card__body'>
                    <View className='ao-card__product-icon'>
                      <Text>📦</Text>
                    </View>
                    <View className='ao-card__product-info'>
                      <Text className='ao-card__product-name'>{order.productName}</Text>
                      <Text className='ao-card__product-meta'>×{order.quantity} · {order.customerName}</Text>
                    </View>
                    <Text className='ao-card__amount'>¥{order.totalAmount.toFixed(2)}</Text>
                  </View>
                </View>
              );
            })}
            {/* Pagination */}
            {totalPages > 1 && (
              <View className='ao-pager'>
                <View
                  className={`ao-pager__btn ${page <= 1 ? 'ao-pager__btn--disabled' : ''}`}
                  onClick={() => page > 1 && fetchOrders(activeTab, page - 1)}
                >
                  <Text>‹ 上一页</Text>
                </View>
                <Text className='ao-pager__info'>{page} / {totalPages}</Text>
                <View
                  className={`ao-pager__btn ${page >= totalPages ? 'ao-pager__btn--disabled' : ''}`}
                  onClick={() => page < totalPages && fetchOrders(activeTab, page + 1)}
                >
                  <Text>下一页 ›</Text>
                </View>
              </View>
            )}
          </View>
        )}
        <View className='ao-spacer' />
      </ScrollView>
    </View>
  );
}
