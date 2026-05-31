import { useEffect, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { View, Text, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

interface Member {
  id: string;
  name: string;
  isLeader: boolean;
}

const MOCK_GROUP = {
  id: 'gbd1',
  title: '丹东99草莓 1盒装 约300g 当日采摘顺丰冷链',
  image: PICTURE_IMAGES.strawberry,
  merchantName: '阳光果园·精选直达',
  price: 29.9,
  originalPrice: 59.9,
  groupPrice: 25.9,
  joined: 18,
  target: 30,
  endTimeOffset: 3 * 3600000 + 2400000,
  salesCount: 1523,
  tags: ['顺丰冷链', '坏果包赔', '产地直供'],
  description:
    '精选丹东99草莓，个大饱满，香甜多汁。全程冷链运输，顺丰空运直达，从采摘到您手中不超过48小时。',
};

const MOCK_MEMBERS: Member[] = [
  { id: 'u1', name: '张小明', isLeader: true },
  { id: 'u2', name: '李芳', isLeader: false },
  { id: 'u3', name: '王大力', isLeader: false },
  { id: 'u4', name: '赵雅琴', isLeader: false },
  { id: 'u5', name: '陈浩', isLeader: false },
  { id: 'u6', name: '刘美玲', isLeader: false },
  { id: 'u7', name: '周杰', isLeader: false },
];

const USER_COLORS = ['#FF8A65', '#FFB74D', '#4FC3F7', '#81C784', '#BA68C8', '#F06292', '#7986CB'];

export default function GroupBuyDetailPage() {
  const [endTime] = useState(() => Date.now() + MOCK_GROUP.endTimeOffset);
  const [now, setNow] = useState(Date.now());
  const [isFav, setIsFav] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diff = endTime - now;
  const ended = diff <= 0;
  const h = Math.max(0, Math.floor(diff / 3600000));
  const m = Math.max(0, Math.floor((diff % 3600000) / 60000));
  const s = Math.max(0, Math.floor((diff % 60000) / 1000));
  const cdParts = ended
    ? ['00', '00', '00']
    : [
        String(h).padStart(2, '0'),
        String(m).padStart(2, '0'),
        String(s).padStart(2, '0'),
      ];

  const progress = Math.min(
    100,
    Math.round((MOCK_GROUP.joined / MOCK_GROUP.target) * 100),
  );
  const left = Math.max(0, MOCK_GROUP.target - MOCK_GROUP.joined);
  const savePercent = (
    ((MOCK_GROUP.originalPrice - MOCK_GROUP.groupPrice) / MOCK_GROUP.originalPrice) *
    100
  ).toFixed(0);
  const emptySlots = Math.min(3, left);

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/index/index' }).catch(() => {});
    });
  };

  return (
    <View className="gbd-page">
      {/* Scrollable */}
      <View className="gbd-content">
        {/* Image */}
        <View className="gbd-image-wrap">
          <View className="gbd-image-frame">
            <Image className="gbd-image" src={MOCK_GROUP.image} mode="aspectFill" />
            <View className="gbd-image__pager">
              <Text className="gbd-image__pager-text">1/2</Text>
            </View>
          </View>
        </View>

        {/* Price & title */}
        <View className="gbd-section">
          <View className="gbd-card">
            <View className="gbd-price-row">
              <Text className="gbd-price__yuan">¥</Text>
              <Text className="gbd-price__num">{MOCK_GROUP.groupPrice}</Text>
              <Text className="gbd-price__orig">¥{MOCK_GROUP.originalPrice}</Text>
              <View className="gbd-price__save">
                <Text className="gbd-price__save-text">省{savePercent}%</Text>
              </View>
            </View>
            <Text className="gbd-title">{MOCK_GROUP.title}</Text>
            <View className="gbd-tags">
              {MOCK_GROUP.tags.map((tag) => (
                <View key={tag} className="gbd-tags__item">
                  <Text className="gbd-tags__text">{tag}</Text>
                </View>
              ))}
            </View>
            <Text className="gbd-desc">{MOCK_GROUP.description}</Text>
            <View className="gbd-meta">
              <Text className="gbd-meta__sales">已售 {MOCK_GROUP.salesCount} 件</Text>
              <View className="gbd-meta__rating">
                <Text className="gbd-meta__stars">★★★★★</Text>
                <Text className="gbd-meta__score">4.9</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Group progress */}
        <View className="gbd-section">
          <View className="gbd-card">
            <View className="gbd-progress-head">
              <Text className="gbd-progress-head__title">拼团进度</Text>
              <View className="gbd-cd">
                {ended ? (
                  <Text className="gbd-cd__ended">已结束</Text>
                ) : (
                  <>
                    <Text className="gbd-cd__icon">⏱</Text>
                    {cdParts.map((part, i) => (
                      <View key={i} className="gbd-cd__group">
                        <View className="gbd-cd__cell">
                          <Text className="gbd-cd__cell-text">{part}</Text>
                        </View>
                        {i < 2 && <Text className="gbd-cd__sep">:</Text>}
                      </View>
                    ))}
                    <Text className="gbd-cd__suffix">后结束</Text>
                  </>
                )}
              </View>
            </View>
            <View className="gbd-progress-meta">
              <Text className="gbd-progress-meta__text">
                已有 <Text className="gbd-progress-meta__num gbd-progress-meta__num--p">{MOCK_GROUP.joined}</Text> 人参与
              </Text>
              <Text className="gbd-progress-meta__text">
                还差 <Text className="gbd-progress-meta__num gbd-progress-meta__num--r">{left}</Text> 人成团
              </Text>
            </View>
            <View className="gbd-progress-bar">
              <View className="gbd-progress-fill" style={{ width: `${progress}%` }} />
            </View>
            <Text className="gbd-progress-tip">
              拼团成功后将以拼团价 ¥{MOCK_GROUP.groupPrice} 购买
            </Text>
          </View>
        </View>

        {/* Members */}
        <View className="gbd-section">
          <View className="gbd-card">
            <View className="gbd-members-head">
              <Text className="gbd-members-head__title">拼团成员</Text>
              <Text className="gbd-members-head__count">
                {MOCK_GROUP.joined}/{MOCK_GROUP.target} 人
              </Text>
            </View>

            {/* Leader */}
            <View className="gbd-leader">
              <View className="gbd-leader__avatar-wrap">
                <View className="gbd-leader__avatar">
                  <Text className="gbd-leader__avatar-text">
                    {MOCK_MEMBERS[0].name.charAt(0)}
                  </Text>
                </View>
                <View className="gbd-leader__badge">
                  <Text className="gbd-leader__badge-text">团长</Text>
                </View>
              </View>
              <View className="gbd-leader__info">
                <Text className="gbd-leader__name">{MOCK_MEMBERS[0].name}</Text>
                <Text className="gbd-leader__sub">发起拼团</Text>
              </View>
              <View className="gbd-leader__status">
                <Text className="gbd-leader__status-text">拼团中</Text>
              </View>
            </View>

            <View className="gbd-divider" />

            {/* Members */}
            <View className="gbd-members">
              {MOCK_MEMBERS.slice(1).map((m, i) => (
                <View key={m.id} className="gbd-member">
                  <View
                    className="gbd-member__avatar"
                    style={{ background: USER_COLORS[i % USER_COLORS.length] }}
                  >
                    <Text className="gbd-member__avatar-text">{m.name.charAt(0)}</Text>
                  </View>
                  <Text className="gbd-member__name">{m.name}</Text>
                  <View className="gbd-member__status">
                    <Text className="gbd-member__status-check">✓</Text>
                    <Text className="gbd-member__status-text">已参团</Text>
                  </View>
                </View>
              ))}

              {MOCK_GROUP.joined > MOCK_MEMBERS.length && (
                <View className="gbd-member">
                  <View className="gbd-member__avatar gbd-member__avatar--more">
                    <Text className="gbd-member__avatar-more-text">
                      +{MOCK_GROUP.joined - MOCK_MEMBERS.length}
                    </Text>
                  </View>
                  <Text className="gbd-member__name gbd-member__name--muted">
                    更多成员...
                  </Text>
                </View>
              )}

              {Array.from({ length: emptySlots }).map((_, i) => (
                <View key={`empty-${i}`} className="gbd-member">
                  <View className="gbd-member__avatar gbd-member__avatar--empty">
                    <Text className="gbd-member__avatar-empty-icon">👤</Text>
                  </View>
                  <Text className="gbd-member__name gbd-member__name--muted">
                    等待加入...
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Merchant */}
        <View className="gbd-section gbd-section--last">
          <View className="gbd-card">
            <View className="gbd-merchant">
              <View className="gbd-merchant__avatar">
                <Text className="gbd-merchant__avatar-text">
                  {MOCK_GROUP.merchantName.charAt(0)}
                </Text>
              </View>
              <View className="gbd-merchant__info">
                <Text className="gbd-merchant__name">{MOCK_GROUP.merchantName}</Text>
                <Text className="gbd-merchant__sub">已服务 12,580 人</Text>
              </View>
              <View className="gbd-merchant__btn">
                <Text className="gbd-merchant__btn-text">进店</Text>
              </View>
            </View>
          </View>
        </View>

        <View className="gbd-content__pad" />
      </View>

      {/* Bottom Action Bar */}
      <View className="gbd-actionbar">
        <View
          className="gbd-actionbar__icon-btn"
          onClick={() => setIsFav((v) => !v)}
        >
          <Text className={`gbd-actionbar__icon ${isFav ? 'gbd-actionbar__icon--fav' : ''}`}>
            {isFav ? '❤' : '♡'}
          </Text>
          <Text className="gbd-actionbar__icon-label">收藏</Text>
        </View>
        <View
          className="gbd-actionbar__cta"
          onClick={() => setJoined((v) => !v)}
        >
          {joined ? (
            <View className="gbd-actionbar__cta-inner">
              <Text className="gbd-actionbar__cta-check">✓</Text>
              <Text className="gbd-actionbar__cta-text">已参团</Text>
            </View>
          ) : (
            <View className="gbd-actionbar__cta-inner">
              <Text className="gbd-actionbar__cta-yuan">¥</Text>
              <Text className="gbd-actionbar__cta-num">{MOCK_GROUP.groupPrice}</Text>
              <Text className="gbd-actionbar__cta-text">一键参团</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
