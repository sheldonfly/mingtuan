import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface AdminStats {
  todayOrders: number;
  todayRevenue: number;
  totalUsers: number;
  totalProducts: number;
  recentOrders: RecentOrder[];
  pendingWithdrawals?: number;
  frozen?: number;
  activeRule?: Record<string, unknown>;
}

interface RecentOrder {
  orderNo: string;
  productName: string;
  amount: number;
  status: string;
}

const MOCK_STATS: AdminStats = {
  todayOrders: 28,
  todayRevenue: 3896.5,
  totalUsers: 1243,
  totalProducts: 87,
  pendingWithdrawals: 3,
  frozen: 1,
  recentOrders: [
    { orderNo: 'ORD20250108001', productName: '丹东99草莓 1盒装', amount: 49.9, status: '待发货' },
    { orderNo: 'ORD20250108002', productName: '手工欧包 全麦酸种', amount: 38.0, status: '已完成' },
    { orderNo: 'ORD20250108003', productName: '挪威三文鱼 1.2kg', amount: 128.0, status: '待收货' },
    { orderNo: 'ORD20250108004', productName: '日本宇治抹茶粉', amount: 45.9, status: '已取消' },
    { orderNo: 'ORD20250108005', productName: '新疆冰糖心苹果 5斤', amount: 34.9, status: '已完成' }
  ]
};

const STATUS_STYLE: Record<string, { text: string; bg: string }> = {
  待付款: { text: '#ea580c', bg: '#fff7ed' },
  待发货: { text: '#2563eb', bg: '#eff6ff' },
  待收货: { text: '#7c3aed', bg: '#f5f3ff' },
  已完成: { text: '#059669', bg: '#ecfdf5' },
  已取消: { text: '#6b7280', bg: '#f9fafb' },
  售后中: { text: '#ef4444', bg: '#fef2f2' }
};

const STAT_CARDS = (s: AdminStats) => [
  { label: '今日订单', value: String(s.todayOrders), desc: '当天新增订单', iconBg: '#ffedd5', iconColor: '#ea580c', icon: '🛍' },
  { label: '今日收入', value: `¥${s.todayRevenue.toLocaleString('zh-CN')}`, desc: '已完成收入', iconBg: '#ecfdf5', iconColor: '#059669', icon: '💵' },
  { label: '总用户', value: String(s.totalUsers), desc: '平台注册用户', iconBg: '#e0f2fe', iconColor: '#0369a1', icon: '👥' },
  { label: '商品总数', value: String(s.totalProducts), desc: '在售商品数量', iconBg: '#ede9fe', iconColor: '#7c3aed', icon: '📦' }
];

const ACTIONS = [
  { label: '用户管理', url: '/pages/admin-users/index', icon: '👤' },
  { label: '订单管理', url: '/pages/admin-orders/index', icon: '📋' },
  { label: '评价审核', url: '/pages/admin-reviews/index', icon: '💬' },
  { label: '代理审核', url: '/pages/admin-agents/index', icon: '✅', badgeKey: 'pendingAgentCount' as const },
  { label: '提现审核', url: '/pages/admin-agent-withdrawals/index', icon: '💰', badgeKey: 'pendingWithdrawals' as const },
  { label: '分润规则', url: '/pages/admin-agent-rules/index', icon: '🛡' },
  { label: '关系树', url: '/pages/admin-agent-tree/index', icon: '🌐' },
  { label: '佣金流水', url: '/pages/admin-agent-commissions/index', icon: '📊', badgeKey: 'frozen' as const },
  { label: '奖励台账', url: '/pages/admin-agent-rewards/index', icon: '🎁' },
  { label: '收益报表', url: '/pages/admin-agent-reports/index', icon: '📈' },
  { label: '操作日志', url: '/pages/admin-agent-logs/index', icon: '🔍' }
];

const CARD_TONES = [
  { text: '#ea580c', bg: 'linear-gradient(135deg, #fff7ed, #ffffff)', border: '#fed7aa' },
  { text: '#059669', bg: 'linear-gradient(135deg, #ecfdf5, #ffffff)', border: '#a7f3d0' },
  { text: '#0369a1', bg: 'linear-gradient(135deg, #e0f2fe, #ffffff)', border: '#bae6fd' },
  { text: '#7c3aed', bg: 'linear-gradient(135deg, #ede9fe, #ffffff)', border: '#ddd6fe' }
];

export default function AdminPage() {
  const [currentUser] = useState(getCurrentUser());
  const [stats, setStats] = useState<AdminStats>(MOCK_STATS);
  const [pendingAgentCount, setPendingAgentCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const data = await request<AdminStats>('/api/admin/stats', { auth: false });
      if (data) setStats(data);
    } catch {
      setStats(MOCK_STATS);
    }
    try {
      const agents = await request<unknown[]>('/api/admin/agents?status=pending', { auth: false });
      setPendingAgentCount(Array.isArray(agents) ? agents.length : 0);
    } catch {
      setPendingAgentCount(0);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useDidShow(() => {
    fetchDashboard();
  });

  const goBack = () => {
    Taro.switchTab({ url: '/pages/profile/index' });
  };

  const badges: Record<string, number> = {
    pendingAgentCount,
    pendingWithdrawals: stats.pendingWithdrawals || 0,
    frozen: stats.frozen || 0
  };

  return (
    <View className='admin-page'>

      <ScrollView scrollY className='admin-scroll'>
        {/* 顶部横幅 */}
        <View className='admin-banner'>
          <View className='admin-banner__circle1' />
          <View className='admin-banner__circle2' />
          <View className='admin-banner__row'>
            <View className='admin-banner__icon-wrap'>
              <Text className='admin-banner__icon'>🛡</Text>
            </View>
            <View className='admin-banner__info'>
              <Text className='admin-banner__title'>管理员面板</Text>
              <Text className='admin-banner__sub'>系统运营管理中心</Text>
            </View>
            <View className='admin-banner__badge'>
              <Text>管理员</Text>
            </View>
          </View>
          {stats.activeRule && (
            <View className='admin-banner__rule'>
              <Text>
                当前规则：服务费 {Number(stats.activeRule.platformFeeRate || 0) * 100}% · 渠道池{' '}
                {Number(stats.activeRule.channelPoolRate || 0) * 100}% · T+
                {String(stats.activeRule.settleDelayDays || 3)}
              </Text>
            </View>
          )}
        </View>

        {/* 统计卡片 */}
        <View className='admin-stats'>
          {STAT_CARDS(stats).map((card, i) => {
            const tone = CARD_TONES[i];
            return (
              <View
                key={card.label}
                className='admin-stat'
                style={{ background: tone.bg, borderColor: tone.border }}
              >
                <View className='admin-stat__top'>
                  <View>
                    <Text className='admin-stat__label'>{card.label}</Text>
                    {loading ? (
                      <View className='admin-stat__skel' />
                    ) : (
                      <Text className='admin-stat__value' style={{ color: '#0f172a' }}>
                        {card.value}
                      </Text>
                    )}
                  </View>
                  <View className='admin-stat__icon-wrap' style={{ background: card.iconBg }}>
                    <Text className='admin-stat__icon'>{card.icon}</Text>
                  </View>
                </View>
                <View className='admin-stat__bottom'>
                  <Text className='admin-stat__desc'>{card.desc}</Text>
                  <Text className='admin-stat__arrow' style={{ color: tone.text }}>↗</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* 快捷操作 */}
        <View className='admin-section'>
          <Text className='admin-section__title'>快捷操作</Text>
          <View className='admin-actions'>
            {ACTIONS.map(action => {
              const badge = action.badgeKey ? badges[action.badgeKey] : 0;
              return (
                <View
                  key={action.label}
                  className='admin-action'
                  onClick={() => Taro.navigateTo({ url: action.url })}
                >
                  <View className='admin-action__icon-wrap'>
                    <Text className='admin-action__icon'>{action.icon}</Text>
                    {badge > 0 && (
                      <View className='admin-action__badge'>
                        <Text>{badge > 99 ? '99+' : String(badge)}</Text>
                      </View>
                    )}
                  </View>
                  <Text className='admin-action__label'>{action.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 最近订单 */}
        <View className='admin-section admin-section--last'>
          <View className='admin-section__head'>
            <Text className='admin-section__title'>最近订单</Text>
            <View
              className='admin-section__more'
              onClick={() => Taro.navigateTo({ url: '/pages/admin-orders/index' })}
            >
              <Text>查看全部</Text>
              <Text className='admin-section__more-arrow'>›</Text>
            </View>
          </View>
          <View className='admin-orders-list'>
            {loading ? (
              <View className='admin-orders-list__skeleton'>
                {[1, 2, 3].map(i => (
                  <View key={i} className='admin-orders-list__skel-item' />
                ))}
              </View>
            ) : stats.recentOrders.length === 0 ? (
              <View className='admin-orders-list__empty'>
                <Text className='admin-orders-list__empty-icon'>📋</Text>
                <Text>暂无订单数据</Text>
              </View>
            ) : (
              stats.recentOrders.map(order => {
                const style = STATUS_STYLE[order.status] || { text: '#6b7280', bg: '#f9fafb' };
                return (
                  <View key={order.orderNo} className='admin-order-row'>
                    <View className='admin-order-row__main'>
                      <Text className='admin-order-row__no'>{order.orderNo}</Text>
                      <Text className='admin-order-row__product'>{order.productName}</Text>
                    </View>
                    <View className='admin-order-row__right'>
                      <Text className='admin-order-row__amount'>
                        ¥{order.amount.toFixed(2)}
                      </Text>
                      <View
                        className='admin-order-row__status'
                        style={{ color: style.text, background: style.bg }}
                      >
                        <Text>{order.status}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </View>

        <View className='admin-bottom-spacer' />
      </ScrollView>
    </View>
  );
}
