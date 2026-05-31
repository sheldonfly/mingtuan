import { useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

type CouponTab = '可领取' | '我的券';
type CouponType = '满减' | '折扣' | '新人' | '品类';

interface Coupon {
  id: string;
  title: string;
  condition: string;
  amount: number;
  type: CouponType;
  startTime: string;
  endTime: string;
  claimed: boolean;
  used: boolean;
  merchantScope: string;
  color: string; // gradient key
}

// 6 种渐变映射，对应 Tailwind from-* to-*
const GRADIENTS: Record<string, string> = {
  purple: 'linear-gradient(135deg, #a855f7, #7c3aed)', // purple-500 → violet-600
  emerald: 'linear-gradient(135deg, #10b981, #0d9488)', // emerald-500 → teal-600
  amber: 'linear-gradient(135deg, #f59e0b, #ea580c)', // amber-500 → orange-600
  rose: 'linear-gradient(135deg, #f43f5e, #db2777)', // rose-500 → pink-600
  blue: 'linear-gradient(135deg, #3b82f6, #4f46e5)', // blue-500 → indigo-600
  cyan: 'linear-gradient(135deg, #06b6d4, #2563eb)', // cyan-500 → blue-600
};

const MOCK_COUPONS: Coupon[] = [
  { id: 'c1', title: '新人专享券', condition: '满49可用', amount: 20, type: '新人', startTime: '2025-01-01', endTime: '2025-02-28', claimed: false, used: false, merchantScope: '全平台通用', color: 'purple' },
  { id: 'c2', title: '生鲜品类券', condition: '满99可用', amount: 30, type: '品类', startTime: '2025-01-10', endTime: '2025-02-10', claimed: false, used: false, merchantScope: '生鲜水果类', color: 'emerald' },
  { id: 'c3', title: '限时折扣券', condition: '满59可用', amount: 15, type: '满减', startTime: '2025-01-15', endTime: '2025-01-31', claimed: false, used: false, merchantScope: '阳光果园', color: 'amber' },
  { id: 'c4', title: '会员福利券', condition: '满199可用', amount: 50, type: '折扣', startTime: '2025-01-01', endTime: '2025-03-31', claimed: true, used: false, merchantScope: '全平台通用', color: 'rose' },
  { id: 'c5', title: '分享奖励券', condition: '满39可用', amount: 10, type: '新人', startTime: '2025-01-12', endTime: '2025-02-12', claimed: true, used: true, merchantScope: '全平台通用', color: 'blue' },
  { id: 'c6', title: '海鲜专享券', condition: '满128可用', amount: 40, type: '品类', startTime: '2025-01-08', endTime: '2025-02-08', claimed: false, used: false, merchantScope: '海鲜水产类', color: 'cyan' },
];

const TYPE_LABELS: Record<CouponType, string> = {
  '满减': '满减券',
  '折扣': '折扣券',
  '新人': '新人券',
  '品类': '品类券',
};

export default function CouponCenterPage() {
  const [activeTab, setActiveTab] = useState<CouponTab>('可领取');
  const [coupons, setCoupons] = useState<Coupon[]>(MOCK_COUPONS);
  const [claiming, setClaiming] = useState<string | null>(null);

  const availableCoupons = coupons.filter((c) => !c.claimed);
  const myCoupons = coupons.filter((c) => c.claimed);
  const displayCoupons = activeTab === '可领取' ? availableCoupons : myCoupons;

  const handleClaim = (couponId: string) => {
    if (claiming) return;
    setClaiming(couponId);
    setTimeout(() => {
      setCoupons((prev) =>
        prev.map((c) => (c.id === couponId ? { ...c, claimed: true } : c)),
      );
      setClaiming(null);
      Taro.showToast({ title: '领取成功', icon: 'success', duration: 1200 });
    }, 800);
  };

  const tabs: CouponTab[] = ['可领取', '我的券'];

  return (
    <View className="cc-page">
      {/* Tabs */}
      <View className="cc-tabs">
        {tabs.map((tab) => {
          const count = tab === '可领取' ? availableCoupons.length : myCoupons.length;
          const isActive = activeTab === tab;
          return (
            <View
              key={tab}
              className={`cc-tabs__item ${isActive ? 'cc-tabs__item--active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              <Text className={`cc-tabs__label ${isActive ? 'cc-tabs__label--active' : ''}`}>
                {tab}
                <Text className="cc-tabs__count">({count})</Text>
              </Text>
              {isActive && <View className="cc-tabs__indicator" />}
            </View>
          );
        })}
      </View>

      {/* Banner */}
      <View className="cc-banner-wrap">
        <View className="cc-banner">
          <View className="cc-banner__text">
            <Text className="cc-banner__title">领券中心</Text>
            <Text className="cc-banner__sub">每日上新，拼团更优惠</Text>
          </View>
          <Text className="cc-banner__icon">🎁</Text>
        </View>
      </View>

      {/* Coupon List */}
      <View className="cc-list">
        {displayCoupons.length === 0 ? (
          <View className="cc-empty">
            <View className="cc-empty__icon">
              <Text className="cc-empty__icon-text">🎫</Text>
            </View>
            <Text className="cc-empty__text">
              {activeTab === '可领取' ? '暂无可领取优惠券' : '暂无优惠券'}
            </Text>
          </View>
        ) : (
          displayCoupons.map((coupon) => (
            <View
              key={coupon.id}
              className={`cc-card ${coupon.used ? 'cc-card--used' : ''}`}
            >
              <View className="cc-card__top">
                {/* Left: Amount */}
                <View
                  className="cc-card__amount"
                  style={{ background: GRADIENTS[coupon.color] }}
                >
                  <Text className="cc-card__yuan">¥</Text>
                  <Text className="cc-card__num">{coupon.amount}</Text>
                  <Text className="cc-card__cond">{coupon.condition}</Text>
                  {/* 缺口圆点 */}
                  <View className="cc-card__notch cc-card__notch--top" />
                  <View className="cc-card__notch cc-card__notch--mid" />
                  <View className="cc-card__notch cc-card__notch--bottom" />
                </View>

                {/* Right: Info */}
                <View className="cc-card__info">
                  <View>
                    <View className="cc-card__title-row">
                      <Text className="cc-card__title">{coupon.title}</Text>
                      <View className="cc-card__badge">
                        <Text className="cc-card__badge-text">{TYPE_LABELS[coupon.type]}</Text>
                      </View>
                    </View>
                    <Text className="cc-card__scope">{coupon.merchantScope}</Text>
                  </View>
                  <View className="cc-card__expire">
                    <Text className="cc-card__expire-icon">⏱</Text>
                    <Text className="cc-card__expire-text">{coupon.endTime} 到期</Text>
                  </View>
                </View>
              </View>

              <View className="cc-card__action">
                <Text className="cc-card__action-meta">
                  {coupon.condition} · {coupon.merchantScope}
                </Text>
                {coupon.used ? (
                  <Text className="cc-card__btn-used">已使用</Text>
                ) : coupon.claimed ? (
                  <View className="cc-card__claimed">
                    <Text className="cc-card__claimed-check">✓</Text>
                    <Text className="cc-card__claimed-text">已领取</Text>
                  </View>
                ) : (
                  <View
                    className={`cc-card__btn ${claiming === coupon.id ? 'cc-card__btn--loading' : ''}`}
                    onClick={() => handleClaim(coupon.id)}
                  >
                    <Text className="cc-card__btn-text">
                      {claiming === coupon.id ? '...' : '立即领取'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
        <View className="cc-list__pad" />
      </View>
    </View>
  );
}
