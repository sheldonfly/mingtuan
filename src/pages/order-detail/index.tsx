import { useEffect, useRef, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { resolveImage } from '@/lib/image-resolver';
import './index.scss';

type OrderStatus = '待付款' | '待发货' | '已发货' | '待收货' | '已完成' | '已取消' | '售后中';

const STATUS_CONF: Record<OrderStatus, { bg: string; color: string; icon: string; tip: string }> = {
  '待付款': { bg: '#faf5ff', color: '#9333ea', icon: '💳', tip: '订单将在30分钟后自动取消' },
  '待发货': { bg: '#fffbeb', color: '#d97706', icon: '📦', tip: '商家正在准备发货，请耐心等待' },
  '已发货': { bg: '#ecfdf5', color: '#059669', icon: '🚚', tip: '商品已发出，请注意查收' },
  '待收货': { bg: '#eff6ff', color: '#2563eb', icon: '🚚', tip: '商品已发出，请注意查收' },
  '已完成': { bg: '#ecfdf5', color: '#059669', icon: '✓', tip: '交易已完成，感谢购买' },
  '已取消': { bg: '#f9fafb', color: '#6b7280', icon: '⚠', tip: '订单已取消' },
  '售后中': { bg: '#fff1f2', color: '#e11d48', icon: '↻', tip: '售后正在处理中' },
};

type OrderDetail = {
  id: string;
  orderNo: string;
  status: OrderStatus;
  merchant: {
    id: string;
    name: string;
    avatar?: string;
  };
  product: {
    id: string;
    name: string;
    image: string;
    price: number;
    quantity: number;
    spec?: string;
  };
  totalAmount: number;
  payAmount: number;
  payMethod?: string;
  addressSnapshot?: string;
  remark?: string;
  date?: string;
  createdAt?: string | number;
  expiresAt?: string | number;
  serverTime?: string | number;
  logisticsCompany?: string;
  logisticsTrackingNo?: string;
  logisticsStatus?: string;
};

function formatPrice(price: number) {
  return price % 1 === 0 ? price.toFixed(0) : price.toFixed(1);
}

function normalizeOrder(value: unknown): OrderDetail | null {
  const row = ((value as { order?: unknown } | null)?.order || value) as Record<string, any> | null;
  if (!row || typeof row !== 'object' || !row.id) return null;
  const product = (row.product || {}) as Record<string, any>;
  const merchant = (row.merchant || {}) as Record<string, any>;
  const quantity = Number(row.quantity || product.quantity || 1);
  const price = Number(row.productPrice || product.price || 0);
  const totalAmount = Number(row.totalAmount || row.payAmount || price * quantity || 0);
  return {
    id: String(row.id),
    orderNo: String(row.orderNo || row.order_no || row.id),
    status: String(row.status || '待付款') as OrderStatus,
    merchant: {
      id: String(merchant.id || row.merchantId || ''),
      name: String(merchant.name || row.merchantName || '团长'),
      avatar: resolveImage(String(merchant.avatar || row.merchantAvatar || ''))
    },
    product: {
      id: String(product.id || row.productId || row.product_id || ''),
      name: String(product.name || row.productName || '未命名商品'),
      image: resolveImage(String(product.image || row.productImage || '')),
      price,
      quantity,
      spec: String(product.spec || row.spec || '')
    },
    totalAmount,
    payAmount: Number(row.payAmount || totalAmount),
    payMethod: String(row.payMethod || ''),
    addressSnapshot: String(row.addressSnapshot || row.address_snapshot || ''),
    remark: String(row.remark || ''),
    date: String(row.date || ''),
    createdAt: row.createdAt || row.created_at || row.date || '',
    expiresAt: row.expiresAt || row.expires_at || '',
    serverTime: row.serverTime || row.server_time || '',
    logisticsCompany: String(row.logisticsCompany || row.logistics_company || ''),
    logisticsTrackingNo: String(row.logisticsTrackingNo || row.logistics_tracking_no || ''),
    logisticsStatus: String(row.logisticsStatus || row.logistics_status || '')
  };
}

function parseAddress(snapshot?: string) {
  const text = (snapshot || '').trim();
  if (!text) return null;
  const parts = text.split(/\s+/).filter(Boolean);
  if (parts.length < 3) {
    return { name: '', phone: '', detail: text };
  }
  return {
    name: parts[0],
    phone: parts[1],
    detail: parts.slice(2).join(' ')
  };
}

function toTimestamp(value?: string | number) {
  if (!value) return 0;
  if (typeof value === 'number') return value > 1_000_000_000_000 ? value : value * 1000;
  const fixed = value.includes('T') ? value : value.replace(/-/g, '/');
  const time = new Date(fixed).getTime();
  return Number.isFinite(time) ? time : 0;
}

function formatCountdown(seconds: number) {
  const safe = Math.max(0, seconds);
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function OrderDetailPage() {
  const router = useRouter();
  const orderId = String(router.params.id || router.params.orderId || '');
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [status, setStatus] = useState<OrderStatus>('待付款');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const autoCancelingRef = useRef(false);

  const fetchOrder = () => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    request<{ success?: boolean; message?: string; order?: unknown }>(
      `/api/orders/${encodeURIComponent(orderId)}`,
      { auth: false }
    )
      .then((data) => {
        const next = normalizeOrder(data);
        if (!next || data?.success === false) throw new Error(data?.message || '订单不存在');
        setOrder(next);
        setStatus(next.status);
      })
      .catch((error) => {
        Taro.showToast({ title: error instanceof Error ? error.message : '订单加载失败', icon: 'none' });
        setOrder(null);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchOrder();
  }, [orderId]);

  useEffect(() => {
    if (!order || status !== '待付款') {
      setRemainingSeconds(0);
      autoCancelingRef.current = false;
      return;
    }
    const createdTime = toTimestamp(order.createdAt);
    const expireTime = toTimestamp(order.expiresAt) || (createdTime ? createdTime + 30 * 60 * 1000 : 0);
    const serverTime = toTimestamp(order.serverTime);
    const serverOffset = serverTime ? serverTime - Date.now() : 0;
    if (!expireTime) {
      setRemainingSeconds(0);
      return;
    }
    const tick = () => {
      const next = Math.max(0, Math.ceil((expireTime - (Date.now() + serverOffset)) / 1000));
      setRemainingSeconds(next);
      if (next <= 0 && !autoCancelingRef.current) {
        autoCancelingRef.current = true;
        request(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
          method: 'POST',
          data: {}
        })
          .catch(() => null)
          .finally(() => {
            setStatus('已取消');
            setOrder((prev) => prev ? { ...prev, status: '已取消' } : prev);
            fetchOrder();
          });
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [order, status]);

  if (loading) {
    return (
      <View className="od-page">
        <View className="od-empty">
          <Text className="od-empty__text">订单加载中...</Text>
        </View>
      </View>
    );
  }

  if (!order) {
    return (
      <View className="od-page">
        <View className="od-empty">
          <Text className="od-empty__icon">📄</Text>
          <Text className="od-empty__text">订单不存在</Text>
        </View>
      </View>
    );
  }

  const subtotal = order.product.price * order.product.quantity;
  const actualPay = order.payAmount || order.totalAmount || subtotal;
  const conf = STATUS_CONF[status] || STATUS_CONF['已取消'];
  const address = parseAddress(order.addressSnapshot);
  const countdownText = status === '待付款' && remainingSeconds > 0
    ? `剩余 ${formatCountdown(remainingSeconds)} 自动取消`
    : conf.tip;

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/profile/index' }).catch(() => {});
    });
  };

  const handleCopyText = (text: string, title = '已复制') => {
    if (!text) return;
    Taro.setClipboardData({ data: text })
      .then(() => Taro.showToast({ title, icon: 'success' }))
      .catch(() => {});
  };

  const handleCopy = () => handleCopyText(order.orderNo);

  const handleReview = () => {
    const params = [
      `orderId=${encodeURIComponent(order.id)}`,
      order.product.id ? `productId=${encodeURIComponent(order.product.id)}` : ''
    ].filter(Boolean).join('&');
    Taro.navigateTo({ url: `/pages/review-write/index?${params}` })
      .catch(() => Taro.showToast({ title: '无法打开评价页', icon: 'none' }));
  };

  const handleAction = async (action: string) => {
    if (actionLoading) return;
    setActionLoading(action);
    try {
      if (action === 'cancel') {
        await request(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: 'POST', data: {} });
        setStatus('已取消');
        setOrder((prev) => prev ? { ...prev, status: '已取消' } : prev);
        Taro.showToast({ title: '已取消', icon: 'success' });
      }
      if (action === 'confirm') {
        await request(`/api/orders/${encodeURIComponent(order.id)}/confirm`, { method: 'POST', data: {} });
        setStatus('已完成');
        setOrder((prev) => prev ? { ...prev, status: '已完成' } : prev);
        Taro.showToast({ title: '已确认收货', icon: 'success' });
      }
      if (action === 'pay') {
        const payRes = await request<{ success?: boolean; message?: string; order?: unknown }>(`/api/orders/${encodeURIComponent(order.id)}/pay`, {
          method: 'POST',
          data: { payMethod: 'wallet' }
        });
        if (payRes?.success === false) {
          const next = normalizeOrder(payRes);
          if (next) {
            setOrder(next);
            setStatus(next.status);
          }
          throw new Error(payRes.message || '支付失败');
        }
        setStatus('待发货');
        setOrder((prev) => prev ? { ...prev, status: '待发货', payMethod: 'wallet' } : prev);
        Taro.showToast({ title: '支付成功', icon: 'success' });
      }
      if (action === 'logistics') {
        Taro.showToast({ title: '功能开发中', icon: 'none' });
      }
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '操作失败', icon: 'none' });
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <View className="od-page">
      {/* Content */}
      <View className="od-content">
        {/* Status banner */}
        <View className="od-status" style={{ background: conf.bg }}>
          <View className="od-status__row">
            <View className="od-status__icon-wrap">
              <Text className="od-status__icon" style={{ color: conf.color }}>
                {conf.icon}
              </Text>
            </View>
            <View>
              <Text className="od-status__title" style={{ color: conf.color }}>
                {status}
              </Text>
              <Text className="od-status__tip">{countdownText}</Text>
            </View>
          </View>
        </View>

        {/* Address */}
        {status !== '已取消' && (
          <View className="od-card od-card--row">
            <View className="od-addr__icon">
              <Text className="od-addr__icon-text">📍</Text>
            </View>
            <View className="od-addr__body">
              {address ? (
                <>
                  {(address.name || address.phone) && (
                    <View className="od-addr__head">
                      {address.name && <Text className="od-addr__name">{address.name}</Text>}
                      {address.phone && <Text className="od-addr__phone">{address.phone}</Text>}
                    </View>
                  )}
                  <Text className="od-addr__detail">{address.detail}</Text>
                </>
              ) : (
                <Text className="od-addr__detail">暂无收货地址</Text>
              )}
            </View>
          </View>
        )}

        {/* Product card */}
        <View className="od-card od-card--no-pad">
          <View className="od-merchant">
            <View className="od-merchant__badge">
              <Text className="od-merchant__badge-text">团</Text>
            </View>
            <Text className="od-merchant__name">{order.merchant.name}</Text>
          </View>
          <View className="od-divider" />
          <View className="od-product">
            {order.product.image ? (
              <Image className="od-product__img" src={order.product.image} mode="aspectFill" />
            ) : (
              <View className="od-product__img od-product__img--empty">
                <Text>商品</Text>
              </View>
            )}
            <View className="od-product__info">
              <Text className="od-product__name">{order.product.name}</Text>
              {order.product.spec && <Text className="od-product__spec">{order.product.spec}</Text>}
              <View className="od-product__bottom">
                <View className="od-product__price-wrap">
                  <Text className="od-product__yuan">¥</Text>
                  <Text className="od-product__price">{formatPrice(order.product.price)}</Text>
                </View>
                <Text className="od-product__qty">×{order.product.quantity}</Text>
              </View>
            </View>
          </View>
          <View className="od-subtotal">
            <Text className="od-subtotal__label">小计：</Text>
            <Text className="od-subtotal__yuan">¥</Text>
            <Text className="od-subtotal__num">{formatPrice(subtotal)}</Text>
          </View>
        </View>

        {/* Order info */}
        <View className="od-card">
          <Text className="od-card__title">订单信息</Text>
          <View className="od-info-list">
            <View className="od-info-row">
              <Text className="od-info-row__label">订单编号</Text>
              <View className="od-info-row__value-wrap">
                <Text className="od-info-row__value">{order.orderNo}</Text>
                <View className="od-info-row__copy" onClick={handleCopy}>
                  <Text className="od-info-row__copy-icon">⎘</Text>
                </View>
              </View>
            </View>
            <View className="od-info-row">
              <Text className="od-info-row__label">下单时间</Text>
              <Text className="od-info-row__value">{String(order.createdAt || order.date || '')}</Text>
            </View>
            <View className="od-info-row">
              <Text className="od-info-row__label">支付方式</Text>
              <Text className="od-info-row__value">
                {status === '待付款' ? '未支付' : order.payMethod || '余额支付'}
              </Text>
            </View>
          </View>
        </View>

        {(order.logisticsCompany || order.logisticsTrackingNo || status === '已发货' || status === '待收货') && (
          <View className="od-card">
            <Text className="od-card__title">物流信息</Text>
            <View className="od-info-list">
              <View className="od-info-row">
                <Text className="od-info-row__label">物流公司</Text>
                <Text className="od-info-row__value">{order.logisticsCompany || '暂无'}</Text>
              </View>
              <View className="od-info-row">
                <Text className="od-info-row__label">快递单号</Text>
                <View className="od-info-row__value-wrap">
                  <Text className="od-info-row__value">{order.logisticsTrackingNo || '暂无'}</Text>
                  {order.logisticsTrackingNo && (
                    <View
                      className="od-info-row__copy"
                      onClick={() => handleCopyText(order.logisticsTrackingNo || '')}
                    >
                      <Text className="od-info-row__copy-icon">⎘</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Price breakdown */}
        <View className="od-card">
          <Text className="od-card__title">价格明细</Text>
          <View className="od-info-list">
            <View className="od-info-row">
              <Text className="od-info-row__label">商品金额</Text>
              <Text className="od-info-row__value">¥{formatPrice(subtotal)}</Text>
            </View>
            <View className="od-info-row">
              <Text className="od-info-row__label">运费</Text>
              <Text
                className="od-info-row__value od-info-row__value--green"
              >
                免运费
              </Text>
            </View>
            <View className="od-divider od-divider--full" />
            <View className="od-info-row">
              <Text className="od-info-row__label-strong">实付金额</Text>
              <View className="od-info-row__total">
                <Text className="od-info-row__total-yuan">¥</Text>
                <Text className="od-info-row__total-num">{formatPrice(actualPay)}</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Bottom action bar */}
      <View className="od-actionbar">
        {status === '待付款' && (
          <>
            <View
              className="od-actionbar__btn od-actionbar__btn--ghost"
              onClick={() => actionLoading !== 'cancel' && handleAction('cancel')}
            >
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--ghost">
                {actionLoading === 'cancel' ? '处理中...' : '取消订单'}
              </Text>
            </View>
            <View
              className="od-actionbar__btn od-actionbar__btn--primary"
              onClick={() => actionLoading !== 'pay' && handleAction('pay')}
            >
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--primary">
                {actionLoading === 'pay' ? '处理中...' : '去付款'}
              </Text>
            </View>
          </>
        )}
        {status === '待发货' && (
          <View
            className="od-actionbar__btn od-actionbar__btn--ghost od-actionbar__btn--full"
            onClick={() => Taro.showToast({ title: '功能开发中', icon: 'none' })}
          >
            <Text className="od-actionbar__btn-text od-actionbar__btn-text--ghost">
              申请售后
            </Text>
          </View>
        )}
        {(status === '已发货' || status === '待收货') && (
          <>
            <View
              className="od-actionbar__btn od-actionbar__btn--ghost"
              onClick={() => handleAction('logistics')}
            >
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--ghost">
                查看物流
              </Text>
            </View>
            <View
              className="od-actionbar__btn od-actionbar__btn--primary"
              onClick={() => actionLoading !== 'confirm' && handleAction('confirm')}
            >
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--primary">
                {actionLoading === 'confirm' ? '处理中...' : '确认收货'}
              </Text>
            </View>
          </>
        )}
        {status === '已完成' && (
          <>
            <View className="od-actionbar__btn od-actionbar__btn--ghost" onClick={handleReview}>
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--ghost">
                去评价
              </Text>
            </View>
            <View className="od-actionbar__btn od-actionbar__btn--primary">
              <Text className="od-actionbar__btn-text od-actionbar__btn-text--primary">
                再次购买
              </Text>
            </View>
          </>
        )}
        {status === '售后中' && (
          <View className="od-actionbar__btn od-actionbar__btn--ghost od-actionbar__btn--full">
            <Text className="od-actionbar__btn-text od-actionbar__btn-text--ghost">
              查看售后
            </Text>
          </View>
        )}
        {status === '已取消' && (
          <View className="od-actionbar__btn od-actionbar__btn--primary od-actionbar__btn--full">
            <Text className="od-actionbar__btn-text od-actionbar__btn-text--primary">
              再次购买
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
