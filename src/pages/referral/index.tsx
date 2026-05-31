import { useEffect, useState } from 'react';
import { Button, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface Invitee {
  id: string;
  name: string;
  avatar: string | null;
  phone: string;
  createdAt: string;
  active: boolean;
}

interface CodeResp {
  shareCode?: string;
  inviteeCount?: number;
}
interface StatsResp {
  totalInvitees?: number;
  activeInvitees?: number;
  totalEarnings?: number;
}
interface ListResp {
  list?: Invitee[];
}

function fmtDate(s: string) {
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 邀请好友头像渐变（与 Next.js 端 oklch 公式映射）
const AVATAR_GRADIENTS: Array<[string, string]> = [
  ['#c293ec', '#9166d5'],
  ['#d2a3e9', '#a37ad8'],
  ['#dfb1e2', '#b58cd0'],
  ['#e9bdd6', '#c697c4'],
  ['#f0c6c8', '#d3a4b3'],
  ['#f4ccba', '#dcb1a3']
];

export default function ReferralPage() {
  const [user] = useState(getCurrentUser());

  const [shareCode, setShareCode] = useState('');
  const [inviteCount, setInviteCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [invitees, setInvitees] = useState<Invitee[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showShareTip, setShowShareTip] = useState(false);

  const fetchReferralData = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [codeData, statsData, listData] = await Promise.all([
        request<CodeResp>(`/api/referral/code?userId=${encodeURIComponent(user.id)}`, { auth: false }),
        request<StatsResp>(`/api/referral/stats?userId=${encodeURIComponent(user.id)}`, { auth: false }),
        request<ListResp>(`/api/referral/list?userId=${encodeURIComponent(user.id)}`, { auth: false })
      ]);
      if (codeData?.shareCode) {
        setShareCode(codeData.shareCode);
        setInviteCount(codeData.inviteeCount || 0);
      }
      if (statsData?.totalInvitees !== undefined) {
        setInviteCount(statsData.totalInvitees);
        setActiveCount(statsData.activeInvitees || 0);
        setTotalEarnings(statsData.totalEarnings || 0);
      }
      if (listData?.list) setInvitees(listData.list);
    } catch {
      // silent fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferralData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDidShow(() => {
    fetchReferralData();
  });

  const handleCopyCode = () => {
    if (!shareCode) return;
    Taro.setClipboardData({ data: shareCode })
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
  };

  const handleInvite = () => {
    // 小程序内分享：用户需点击右上角，这里把码复制并提示
    if (shareCode) {
      Taro.setClipboardData({ data: shareCode }).catch(() => undefined);
    }
    setShowShareTip(true);
    setTimeout(() => setShowShareTip(false), 3000);
  };

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  if (!user) {
    return (
      <View className="ref-page">
        <View className="ref-empty-login">
          <Text className="ref-empty-login__icon">🔐</Text>
          <Text className="ref-empty-login__text">请先登录后查看邀请码</Text>
          <Button
            className="ref-empty-login__btn"
            onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}
          >
            去登录
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View className="ref-page">
      <ScrollView scrollY className="ref-scroll">
        <View className="ref-content">
          {/* 邀请码卡片 */}
          <View className="ref-code-card">
            {/* 装饰圆 */}
            <View className="ref-code-card__deco ref-code-card__deco--tr" />
            <View className="ref-code-card__deco ref-code-card__deco--bl" />
            <View className="ref-code-card__deco ref-code-card__deco--mid" />

            <View className="ref-code-card__inner">
              <View className="ref-code-card__head">
                <Text className="ref-code-card__head-icon">🎁</Text>
                <Text className="ref-code-card__head-text">我的专属邀请码</Text>
              </View>

              <View className="ref-code-card__codeRow">
                <View className="ref-code-card__codeBox">
                  <Text className="ref-code-card__code">{loading ? '——' : shareCode || '——'}</Text>
                  <View className="ref-code-card__copyBtn" onClick={handleCopyCode}>
                    <Text className="ref-code-card__copyIcon">{copied ? '✓' : '⧉'}</Text>
                  </View>
                </View>
              </View>

              <Text className="ref-code-card__hint">
                好友使用您的邀请码注册，双方均可获得奖励
              </Text>
            </View>
          </View>

          {/* 统计三件套 */}
          <View className="ref-stats">
            <View className="ref-stat">
              <View className="ref-stat__icon ref-stat__icon--purple">
                <Text>👥</Text>
              </View>
              <Text className="ref-stat__value">{inviteCount}</Text>
              <Text className="ref-stat__label">邀请人数</Text>
            </View>
            <View className="ref-stat">
              <View className="ref-stat__icon ref-stat__icon--emerald">
                <Text>✓</Text>
              </View>
              <Text className="ref-stat__value">{activeCount}</Text>
              <Text className="ref-stat__label">活跃用户</Text>
            </View>
            <View className="ref-stat">
              <View className="ref-stat__icon ref-stat__icon--orange">
                <Text>🪙</Text>
              </View>
              <Text className="ref-stat__value">¥{totalEarnings}</Text>
              <Text className="ref-stat__label">累计收益</Text>
            </View>
          </View>

          {/* 邀请按钮 */}
          <View className="ref-invite">
            {showShareTip && (
              <View className="ref-invite__tip">
                <Text>邀请链接已复制，快去分享吧！</Text>
                <View className="ref-invite__tip-arrow" />
              </View>
            )}
            <Button className="ref-invite__btn" openType="share" onClick={handleInvite}>
              <Text className="ref-invite__btn-icon">📤</Text>
              <Text>邀请好友</Text>
            </Button>
          </View>

          {/* 邀请列表 */}
          <View className="ref-list-block">
            <View className="ref-list-block__head">
              <Text className="ref-list-block__title">我邀请的好友</Text>
              <Text className="ref-list-block__count">{inviteCount} 人</Text>
            </View>

            <View className="ref-list">
              {loading ? (
                <View className="ref-list__empty">
                  <Text className="ref-list__empty-text">加载中…</Text>
                </View>
              ) : invitees.length === 0 ? (
                <View className="ref-list__empty">
                  <Text className="ref-list__empty-icon">👤</Text>
                  <Text className="ref-list__empty-text">还没有邀请好友</Text>
                </View>
              ) : (
                invitees.map((iv, i) => {
                  const grad = AVATAR_GRADIENTS[i % AVATAR_GRADIENTS.length];
                  const initial = (iv.name || '?').charAt(0);
                  return (
                    <View key={iv.id} className="ref-list__item">
                      <View
                        className="ref-list__avatar"
                        style={`background: linear-gradient(135deg, ${grad[0]}, ${grad[1]});`}
                      >
                        <Text className="ref-list__avatar-text">{initial}</Text>
                      </View>
                      <View className="ref-list__info">
                        <View className="ref-list__name-row">
                          <Text className="ref-list__name">{iv.name || '未知用户'}</Text>
                          {iv.active ? (
                            <Text className="ref-list__badge ref-list__badge--active">活跃</Text>
                          ) : (
                            <Text className="ref-list__badge ref-list__badge--inactive">不活跃</Text>
                          )}
                        </View>
                        <Text className="ref-list__time">加入时间：{fmtDate(iv.createdAt)}</Text>
                      </View>
                      <Text className="ref-list__arrow">›</Text>
                    </View>
                  );
                })
              )}
            </View>
          </View>

          <View className="ref-bottom" />
        </View>
      </ScrollView>
    </View>
  );
}
