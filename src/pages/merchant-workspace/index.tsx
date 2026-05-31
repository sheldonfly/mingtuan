import { useCallback, useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { Input, ScrollView, Text, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { getCurrentUser, setCurrentUser } from '@/lib/storage';
import type { User } from '@/lib/types';
import './index.scss';

type TabKey = 'pending' | 'shipped' | 'all';

interface MerchantOrder {
  id: string;
  orderNo: string;
  status: string;
  productName: string;
  productImage?: string;
  spec?: string;
  quantity: number;
  totalAmount: number | string;
  createdAt?: string;
  shipTime?: string;
  notifyStatus?: string;
  logisticsCompany?: string;
  logisticsTrackingNo?: string;
  logisticsStatus?: string;
}

interface Stats {
  totalOrders: number;
  pendingShip: number;
  shipped: number;
  totalSales: number | string;
  todayOrders: number;
}

const TAB_LABELS: { key: TabKey; label: string }[] = [
  { key: 'pending', label: '待发货' },
  { key: 'shipped', label: '已发货' },
  { key: 'all', label: '全部' }
];

const COMPANY_PRESETS = ['顺丰速运', '京东物流', '中通快递', '圆通速递', '韵达快递', '邮政EMS'];

const isPending = (s: string) => /待发货|已支付|paid|pending/i.test(s);
const isShipped = (s: string) => /已发货|shipped|配送中|delivering/i.test(s);

export default function MerchantWorkspacePage() {
  const user = getCurrentUser();
  const [profileUser, setProfileUser] = useState<User | null>(user);
  const [tab, setTab] = useState<TabKey>('pending');
  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({
    totalOrders: 0, pendingShip: 0, shipped: 0, totalSales: 0, todayOrders: 0
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showShip, setShowShip] = useState<MerchantOrder | null>(null);
  const [showBatch, setShowBatch] = useState(false);
  const [shipForm, setShipForm] = useState({ company: '', trackingNo: '' });
  const [batchInput, setBatchInput] = useState('');

  const sellerUserId = user?.id || '';
  const displayName = profileUser?.name || profileUser?.nickname || profileUser?.phone || user?.name || user?.nickname || user?.phone || '团长';

  const loadProfile = useCallback(async () => {
    if (!sellerUserId) return;
    try {
      const data = await request<User>(`/api/user/profile?userId=${encodeURIComponent(sellerUserId)}`, { auth: false });
      if (data?.id) {
        const next = { ...(getCurrentUser() || {}), ...data } as User;
        setProfileUser(next);
        setCurrentUser(next);
      }
    } catch {}
  }, [sellerUserId]);

  const loadStats = useCallback(async () => {
    if (!sellerUserId) return;
    try {
      const data = await request<any>(`/api/merchant/stats?sellerUserId=${encodeURIComponent(sellerUserId)}`);
      if (data?.success) {
        setStats({
          totalOrders: Number(data.totalOrders) || 0,
          pendingShip: Number(data.pendingShip) || 0,
          shipped: Number(data.shipped) || 0,
          totalSales: Number(data.totalSales) || 0,
          todayOrders: Number(data.todayOrders) || 0
        });
      }
    } catch {}
  }, [sellerUserId]);

  const loadOrders = useCallback(async () => {
    if (!sellerUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await request<{ success: boolean; list?: MerchantOrder[] }>(
        `/api/merchant/orders?sellerUserId=${encodeURIComponent(sellerUserId)}`
      );
      const list = data?.success && Array.isArray(data.list) ? data.list : [];
      setOrders(list);
    } catch {
      setOrders([]);
    }
    setLoading(false);
  }, [sellerUserId]);

  useEffect(() => {
    void loadProfile();
    void loadStats();
    void loadOrders();
  }, [loadProfile, loadStats, loadOrders]);

  const filtered = orders.filter((o) => {
    if (tab === 'pending') return isPending(o.status);
    if (tab === 'shipped') return isShipped(o.status);
    return true;
  });

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const selectAll = () => {
    const ids = filtered.filter((o) => isPending(o.status)).map((o) => o.id);
    if (selected.size === ids.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(ids));
    }
  };

  const submitShip = async () => {
    if (!showShip) return;
    if (!shipForm.company.trim() || !shipForm.trackingNo.trim()) {
      Taro.showToast({ title: '请填写完整', icon: 'none' });
      return;
    }
    try {
      const data = await request<{ success: boolean; message?: string }>(
        `/api/merchant/orders/${encodeURIComponent(showShip.id)}/ship`,
        { method: 'PUT', data: { company: shipForm.company.trim(), trackingNo: shipForm.trackingNo.trim() } }
      );
      if (data?.success) {
        Taro.showToast({ title: '发货成功', icon: 'success' });
        setShowShip(null);
        setShipForm({ company: '', trackingNo: '' });
        void loadOrders();
        void loadStats();
      } else {
        Taro.showToast({ title: data?.message || '发货失败', icon: 'none' });
      }
    } catch {
      Taro.showToast({ title: '发货失败', icon: 'none' });
    }
  };

  const submitBatch = async () => {
    const lines = batchInput.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const items: Array<{ orderId: string; company: string; trackingNo: string }> = [];
    for (const line of lines) {
      const parts = line.split(/[,\s\t]+/).filter(Boolean);
      if (parts.length < 3) continue;
      items.push({ orderId: parts[0], company: parts[1], trackingNo: parts[2] });
    }
    if (!items.length) {
      Taro.showToast({ title: '格式：订单号 快递 单号 (每行一条)', icon: 'none' });
      return;
    }
    try {
      const data = await request<{ success: boolean; ok?: number; fail?: number }>(
        '/api/merchant/orders/batch-ship',
        { method: 'POST', data: { items } }
      );
      if (data?.success) {
        Taro.showToast({ title: `成功 ${data.ok || 0} / 失败 ${data.fail || 0}`, icon: 'none' });
        setShowBatch(false);
        setBatchInput('');
        void loadOrders();
        void loadStats();
      } else {
        Taro.showToast({ title: '批量发货失败', icon: 'none' });
      }
    } catch {
      Taro.showToast({ title: '批量发货失败', icon: 'none' });
    }
  };

  const batchNotify = async () => {
    if (!selected.size) {
      Taro.showToast({ title: '请先选择订单', icon: 'none' });
      return;
    }
    try {
      const data = await request<{ success: boolean; ok?: number }>(
        '/api/merchant/orders/batch-notify',
        { method: 'POST', data: { orderIds: Array.from(selected), type: 'ship' } }
      );
      if (data?.success) {
        Taro.showToast({ title: `已通知 ${data.ok || 0} 位客户`, icon: 'success' });
        setSelected(new Set());
        void loadOrders();
      }
    } catch {
      Taro.showToast({ title: '通知失败', icon: 'none' });
    }
  };

  const exportOrders = async () => {
    try {
      const data = await request<{ success: boolean; list?: any[] }>(
        `/api/merchant/orders/export?sellerUserId=${encodeURIComponent(sellerUserId)}`
      );
      if (!data?.success || !Array.isArray(data.list) || !data.list.length) {
        Taro.showToast({ title: '无可导出订单', icon: 'none' });
        return;
      }
      const headers = ['订单号', '状态', '商品', '规格', '数量', '金额', '快递公司', '快递单号', '下单时间'];
      const lines = [headers.join(',')];
      for (const r of data.list) {
        lines.push([
          r.orderNo, r.status, r.productName, r.spec || '', r.quantity, r.totalAmount,
          r.logisticsCompany || '', r.logisticsTrackingNo || '', r.createdAt || ''
        ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
      }
      const csv = lines.join('\n');
      Taro.setClipboardData({
        data: csv,
        success: () => Taro.showToast({ title: '已复制 CSV 到剪贴板', icon: 'success' })
      });
    } catch {
      Taro.showToast({ title: '导出失败', icon: 'none' });
    }
  };

  const formatPrice = (v: number | string) => {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return Number.isFinite(n) ? n.toFixed(2) : '0.00';
  };

  return (
    <View className='mw-page'>
      <View className='mw-hero'>
        <Text className='mw-hero__title'>团长工作台</Text>
        <Text className='mw-hero__subtitle'>{displayName}，欢迎回来</Text>
        <View className='mw-hero__stats'>
          <View className='item'>
            <Text className='num'>{stats.todayOrders}</Text>
            <Text className='label'>今日订单</Text>
          </View>
          <View className='item'>
            <Text className='num'>{stats.pendingShip}</Text>
            <Text className='label'>待发货</Text>
          </View>
          <View className='item'>
            <Text className='num'>{stats.shipped}</Text>
            <Text className='label'>已发货</Text>
          </View>
          <View className='item'>
            <Text className='num'>¥{formatPrice(stats.totalSales)}</Text>
            <Text className='label'>总销售</Text>
          </View>
        </View>
      </View>

      <View className='mw-tabs'>
        {TAB_LABELS.map((t) => (
          <View
            key={t.key}
            className={`tab${tab === t.key ? ' is-active' : ''}`}
            onClick={() => { setTab(t.key); setSelected(new Set()); }}
          >
            <Text>{t.label}</Text>
          </View>
        ))}
      </View>

      <View className='mw-actions'>
        <View className='btn' onClick={selectAll}>
          <Text>{selected.size && tab === 'pending' ? '取消全选' : '全选待发货'}</Text>
        </View>
        <View className='btn is-primary' onClick={() => setShowBatch(true)}>
          <Text>批量发货</Text>
        </View>
        <View className={`btn${selected.size ? '' : ' is-disabled'}`} onClick={batchNotify}>
          <Text>批量通知</Text>
        </View>
        <View className='btn' onClick={exportOrders}>
          <Text>导出订单</Text>
        </View>
        {selected.size > 0 && <Text className='count'>已选 {selected.size}</Text>}
      </View>

      <ScrollView scrollY className='mw-list-wrap'>
        <View className='mw-list'>
          {loading ? (
            <View className='mw-empty'>加载中…</View>
          ) : filtered.length === 0 ? (
            <View className='mw-empty'>暂无订单</View>
          ) : (
            filtered.map((o) => {
              const pending = isPending(o.status);
              const shipped = isShipped(o.status);
              return (
                <View className='mw-card' key={o.id}>
                  {pending && (
                    <View
                      className={`mw-card__check${selected.has(o.id) ? ' is-on' : ''}`}
                      onClick={() => toggleSelect(o.id)}
                    >
                      <Text>{selected.has(o.id) ? '✓' : ''}</Text>
                    </View>
                  )}
                  <View className='mw-card__body'>
                    <View className='mw-card__head'>
                      <Text className='order-no'>#{o.orderNo}</Text>
                      <Text className={`status-tag${shipped ? ' is-shipped' : pending ? ' is-pending' : ''}`}>
                        {o.status}
                      </Text>
                    </View>
                    <Text className='mw-card__product'>{o.productName}</Text>
                    {o.spec && <Text className='mw-card__spec'>{o.spec}</Text>}
                    <View className='mw-card__meta'>
                      <Text>×{o.quantity} · {o.createdAt?.slice(0, 16) || ''}</Text>
                      <Text className='price'>¥{formatPrice(o.totalAmount)}</Text>
                    </View>
                    {o.logisticsCompany && (
                      <View className='mw-card__logistics'>
                        <Text>{o.logisticsCompany} · {o.logisticsTrackingNo}</Text>
                      </View>
                    )}
                    <View className='mw-card__btns'>
                      {pending && (
                        <View
                          className='b primary'
                          onClick={() => { setShowShip(o); setShipForm({ company: '', trackingNo: '' }); }}
                        >
                          <Text>发货</Text>
                        </View>
                      )}
                      <View className='b ghost' onClick={() => Taro.navigateTo({ url: `/pages/order-detail/index?id=${o.id}` })}>
                        <Text>详情</Text>
                      </View>
                      {shipped && (
                        <View className='b ghost' onClick={async () => {
                          try {
                            await request(`/api/merchant/notify/${encodeURIComponent(o.id)}`,
                              { method: 'POST', data: { type: 'ship' } });
                            Taro.showToast({ title: '已通知客户', icon: 'success' });
                          } catch {
                            Taro.showToast({ title: '通知失败', icon: 'none' });
                          }
                        }}>
                          <Text>通知</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {showShip && (
        <View className='mw-modal' onClick={() => setShowShip(null)}>
          <View className='mw-modal__card' onClick={(e) => e.stopPropagation?.()}>
            <Text className='title'>订单发货</Text>
            <Text className='label'>快递公司</Text>
            <Input
              className='input'
              value={shipForm.company}
              placeholder='点击选择或输入'
              onInput={(e) => setShipForm({ ...shipForm, company: e.detail.value })}
            />
            <View style={{ display: 'flex', flexWrap: 'wrap', gap: '8rpx', marginTop: '8rpx' }}>
              {COMPANY_PRESETS.map((c) => (
                <Text
                  key={c}
                  style={{
                    fontSize: '22rpx',
                    padding: '6rpx 14rpx',
                    border: '1rpx solid #ddd',
                    borderRadius: '999rpx',
                    color: shipForm.company === c ? '#c43b3b' : '#666',
                    borderColor: shipForm.company === c ? '#c43b3b' : '#ddd'
                  }}
                  onClick={() => setShipForm({ ...shipForm, company: c })}
                >
                  {c}
                </Text>
              ))}
            </View>
            <Text className='label'>快递单号</Text>
            <Input
              className='input'
              value={shipForm.trackingNo}
              placeholder='请输入快递单号'
              onInput={(e) => setShipForm({ ...shipForm, trackingNo: e.detail.value })}
            />
            <View className='btns'>
              <View className='b ghost' onClick={() => setShowShip(null)}><Text>取消</Text></View>
              <View className='b primary' onClick={submitShip}><Text>确认发货</Text></View>
            </View>
          </View>
        </View>
      )}

      {showBatch && (
        <View className='mw-modal' onClick={() => setShowBatch(false)}>
          <View className='mw-modal__card' onClick={(e) => e.stopPropagation?.()}>
            <Text className='title'>批量发货</Text>
            <Text className='label'>每行一条，格式：订单号 快递公司 快递单号</Text>
            <Input
              className='input'
              value={batchInput}
              placeholder='ord_001 顺丰速运 SF1234567890'
              onInput={(e) => setBatchInput(e.detail.value)}
              style={{ height: '300rpx' }}
            />
            <View className='btns'>
              <View className='b ghost' onClick={() => setShowBatch(false)}><Text>取消</Text></View>
              <View className='b primary' onClick={submitBatch}><Text>提交</Text></View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
