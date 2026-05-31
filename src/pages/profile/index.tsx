import { useEffect, useState } from 'react';
import { Button, Image, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser, setCurrentUser, getToken, clearToken, clearCurrentUser } from '@/lib/storage';
import { emitTabSelected } from '@/lib/tabbar';
import { PROFILE_WALLET_REFRESH_EVENT, consumeProfileWalletRefreshFlag } from '@/lib/profile-refresh';
import {
  Badge,
  IconTile,
  go,
  goWithLogin
} from '@/components/page-shell';
import type { CardAction } from '@/components/page-shell';
import './index.scss';

type StatItem = { label: string; value: string; desc?: string };

type WalletInfo = { balance: number; frozenAmount: number };

type UserSnap = ReturnType<typeof getCurrentUser>;

const tone = (
  v: 'orange' | 'violet' | 'green' | 'blue' | 'pink' | 'amber' | 'slate'
) => v;

export default function ProfilePage() {
  const [user, setUser] = useState<UserSnap>(getCurrentUser());
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [stats, setStats] = useState<StatItem[]>([
    { label: '已完成', value: '12', desc: '订单' },
    { label: '收藏', value: '36', desc: '商品' },
    { label: '关注', value: '8', desc: '团长' },
    { label: '积分', value: '0', desc: '信用' }
  ]);

  const loadProfileData = (userId: string) => {
    request<{ balance: number; frozenAmount: number }>(`/api/wallet?userId=${encodeURIComponent(userId)}`, {
      auth: false
    })
      .then((data) => setWallet({ balance: data.balance, frozenAmount: data.frozenAmount }))
      .catch(() => {});
    request<unknown[]>(`/api/orders?userId=${encodeURIComponent(userId)}`, { auth: false })
      .then((orders) => {
        if (Array.isArray(orders)) {
          const completed = orders.filter((o: unknown) => (o as { status: string }).status === 'completed').length;
          setStats((s) => s.map((it) => (it.label === '已完成' ? { ...it, value: String(completed) } : it)));
        }
      })
      .catch(() => {});
  };

  useDidShow(() => {
    const localUser = getCurrentUser();
    setUser(localUser);
    emitTabSelected('/pages/profile/index');
    const shouldRefreshWallet = consumeProfileWalletRefreshFlag();
    if (localUser?.id) loadProfileData(localUser.id);
    else if (shouldRefreshWallet) setWallet(null);
    const token = getToken();
    if (!token) return;
    request<{ authenticated?: boolean; user?: NonNullable<UserSnap> }>(
      `/api/auth/session?token=${encodeURIComponent(token)}`,
      { auth: false }
    )
      .then((data) => {
        if (!data.authenticated || !data.user) return;
        setCurrentUser(data.user);
        setUser(data.user);
        if (data.user.id) loadProfileData(data.user.id);
      })
      .catch(() => {});
  });

  useEffect(() => {
    if (!user?.id) return;
    loadProfileData(user.id);
  }, [user?.id]);

  useEffect(() => {
    const refreshWallet = () => {
      const latestUser = getCurrentUser();
      if (latestUser?.id) loadProfileData(latestUser.id);
    };
    Taro.eventCenter.on(PROFILE_WALLET_REFRESH_EVENT, refreshWallet);
    return () => {
      Taro.eventCenter.off(PROFILE_WALLET_REFRESH_EVENT, refreshWallet);
    };
  }, []);

  const isAdmin = user?.role === 'admin' || user?.phone === '18888888888';
  const identityVerified = Boolean(user?.verified);
  const faceVerified = Boolean(user?.faceVerified);
  const verificationLabel = identityVerified && faceVerified ? '已认证' : identityVerified ? '待人脸认证' : '未认证';
  const verificationTone = identityVerified && faceVerified ? 'green' : identityVerified ? 'orange' : 'gray';

  const logout = () => {
    Taro.showModal({
      title: '退出登录',
      content: '确定要退出当前账号吗？',
      success: ({ confirm }) => {
        if (!confirm) return;
        clearToken();
        clearCurrentUser();
        setUser(null);
        setWallet(null);
      }
    });
  };

  return (
    <View className="mini-page profile-page">
      <ScrollView className="mini-scroll" scrollY>
        <View className="mini-content">
          {user ? (
            <View className="profile-card profile-card--entry" onClick={() => go('/pages/profile-edit/index')}>
              {user.avatar ? (
                <Image className="avatar-mock profile-avatar-img" src={user.avatar} mode="aspectFill" />
              ) : (
                <View className="avatar-mock">
                  <Text>{(user.name || user.nickname || '鸣').slice(0, 1)}</Text>
                </View>
              )}
              <View className="product-info">
                <Text className="profile-name">{user.name || user.nickname || '未登录用户'}</Text>
                <Text className="product-desc">{user.phone || '验证码登录后自动注册'}</Text>
                <View className="profile-tags">
                  <Badge tone={verificationTone}>{verificationLabel}</Badge>
                  <Badge tone="violet">{user.shareCode || 'MTAB679A'}</Badge>
                  <Badge tone="gray">普通会员</Badge>
                </View>
              </View>
              <Text className="profile-card__chevron">›</Text>
            </View>
          ) : (
            <View className="login-prompt">
              <View className="login-avatar">
                <Text>鸣</Text>
              </View>
              <Text className="hero-title">登录后享受更多服务</Text>
              <Text className="hero-desc">发布任务、管理钱包、邀请好友赚取佣金</Text>
              <Button className="white-pill" onClick={() => go('/pages/login/index')}>
                立即登录
              </Button>
            </View>
          )}

          {user && (
            <View className="stat-grid">
              {stats.map((it) => (
                <View className="stat-card" key={it.label}>
                  <Text className="stat-value">{it.value}</Text>
                  <Text className="stat-label">{it.label}</Text>
                  {it.desc && <Text className="stat-desc">{it.desc}</Text>}
                </View>
              ))}
            </View>
          )}

          <View className="profile-menu">
            {isAdmin && (
              <MenuRow
                icon="管"
                tone="slate"
                title="管理后台"
                desc="用户、订单、评价与代理审核"
                badge="管理员"
                path="/pages/admin/index"
              />
            )}
            <MenuRow icon="任" tone="violet" title="任务管理" desc="已发布与执行的任务" path="/pages/task-manage/index" />
            <MenuRow
              icon="钱"
              tone="green"
              title="我的钱包"
              desc="余额与交易记录"
              right={wallet ? `¥${wallet.balance.toFixed(2)}` : undefined}
              path="/pages/wallet/index"
            />
            <MenuRow
              icon="保"
              tone="amber"
              title="保证金管理"
              desc="任务托管资金与冻结记录"
              right={wallet ? `冻结 ¥${wallet.frozenAmount.toFixed(2)}` : undefined}
              path="/pages/deposit/index"
            />
            <MenuRow icon="邀" tone="pink" title="我的邀请码" desc={`邀请码: ${user?.shareCode || 'MTAB679A'}`} path="/pages/referral/index" />
            <MenuRow icon="帮" tone="orange" title="帮卖中心" desc="帮卖战绩、佣金与开团管理" path="/pages/help-sell-center/index" />
            <MenuRow icon="工" tone="violet" title="团长工作台" desc="发货、统计与订单管理" path="/pages/merchant-workspace/index" />
            <MenuRow icon="分" tone="amber" title="积分商城" desc="积分兑换好物与优惠" path="/pages/points-mall/index" />
            <MenuRow icon="包" tone="pink" title="我的红包" desc="已领红包与活动创建" path="/pages/red-packet/index" />
            <MenuRow icon="发" tone="blue" title="发现广场" desc="热门团购与关注团长" path="/pages/discovery/index" />
            <MenuRow icon="文" tone="green" title="朋友圈素材" desc="一键复制推广文案" path="/pages/materials/index" />
          </View>

          <View className="profile-menu">
            <MenuRow icon="证" tone="green" title="实名认证" desc="实名、人脸与任务发布资质" path="/pages/verify/index" />
            <MenuRow icon="址" tone="blue" title="收货地址" desc="管理收货地址" path="/pages/address/index" />
            <MenuRow icon="卡" tone="orange" title="支付方式" desc="银行卡与支付管理" path="/pages/payment-methods/index" />
            <MenuRow icon="代" tone="violet" title="代理中心" desc="团队裂变、预到账佣金与提现" path="/pages/distribution/index" />
          </View>

          <View className="action-grid">
            {([
              { label: '发布任务', path: '/pages/task-publish/index', tone: 'primary' },
              { label: '帮卖广场', path: '/pages/help-sell-market/index' },
              { label: '售后服务', path: '/pages/after-sale/index' },
              { label: '我的评价', path: '/pages/my-reviews/index' },
              { label: '浏览历史', path: '/pages/browse-history/index' },
              { label: '优惠券', path: '/pages/coupon-center/index' }
            ] as CardAction[]).map((action) => (
              <Button className={`action-card ${action.tone || ''}`} key={action.label} onClick={() => goWithLogin(action.path)}>
                <Text>{action.label}</Text>
              </Button>
            ))}
          </View>

          {user && (
            <View className="profile-logout">
              <Button className="ghost-button" onClick={logout}>
                退出登录
              </Button>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function MenuRow({
  icon,
  tone: t,
  title,
  desc,
  badge,
  right,
  path
}: {
  icon: string;
  tone: ReturnType<typeof tone>;
  title: string;
  desc: string;
  badge?: string;
  right?: string;
  path: string;
}) {
  return (
    <View className="menu-row" onClick={() => goWithLogin(path)}>
      <IconTile icon={icon} tone={t} />
      <View className="product-info">
        <View className="row between">
          <Text className="product-title">{title}</Text>
          {badge && <Badge tone={t === 'slate' ? 'gray' : 'violet'}>{badge}</Badge>}
        </View>
        <Text className="product-desc">{desc}</Text>
      </View>
      {right && <Text className="menu-right">{right}</Text>}
      <Text className="chevron">›</Text>
    </View>
  );
}
