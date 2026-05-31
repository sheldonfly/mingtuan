import { useEffect, useMemo, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { View, Text, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

type TabType = '拼团' | '秒杀' | '预售';

interface GroupBuyItem {
  id: string;
  title: string;
  image: string;
  price: number;
  originalPrice: number;
  groupPrice: number;
  joined: number;
  target: number;
  endTime: number;
  merchantName: string;
  tag: string;
}

function buildMock(): Record<TabType, GroupBuyItem[]> {
  const now = Date.now();
  return {
    '拼团': [
      { id: 'gb1', title: '丹东99草莓 1盒装 约300g 当日采摘', image: PICTURE_IMAGES.strawberry, price: 29.9, originalPrice: 59.9, groupPrice: 25.9, joined: 18, target: 30, endTime: now + 3 * 3600000 + 2400000, merchantName: '阳光果园', tag: '限时拼团' },
      { id: 'gb2', title: '智利进口车厘子 JJ级 2斤装', image: PICTURE_IMAGES.cherries, price: 89.9, originalPrice: 159.9, groupPrice: 79.9, joined: 25, target: 50, endTime: now + 5 * 3600000 + 1200000, merchantName: '海鲜码头', tag: '爆款返场' },
      { id: 'gb3', title: '手工欧包 全麦酸种面包', image: PICTURE_IMAGES.bread, price: 19.9, originalPrice: 39.9, groupPrice: 16.9, joined: 42, target: 50, endTime: now + 1 * 3600000 + 3600000, merchantName: '妈妈的味道', tag: '好评如潮' },
      { id: 'gb4', title: '新疆阿克苏冰糖心苹果 5斤装', image: PICTURE_IMAGES.apples, price: 34.9, originalPrice: 68, groupPrice: 29.9, joined: 8, target: 20, endTime: now + 8 * 3600000, merchantName: '优选生鲜', tag: '产地直发' },
      { id: 'gb5', title: '云南蓝莓 4盒装 大果饱满', image: PICTURE_IMAGES.blueberries, price: 39.9, originalPrice: 79.9, groupPrice: 34.9, joined: 35, target: 40, endTime: now + 2 * 3600000 + 1800000, merchantName: '阳光果园', tag: '当季水果' },
    ],
    '秒杀': [
      { id: 'ms1', title: '挪威三文鱼新鲜整条 约1.2kg', image: PICTURE_IMAGES.salmon, price: 128, originalPrice: 238, groupPrice: 98, joined: 67, target: 100, endTime: now + 1800000, merchantName: '海鲜码头', tag: '疯狂秒杀' },
      { id: 'ms2', title: '日本宇治抹茶粉 100g 仪式级', image: PICTURE_IMAGES.matcha, price: 45.9, originalPrice: 89, groupPrice: 29.9, joined: 89, target: 200, endTime: now + 3600000, merchantName: '进口食品专营', tag: '超值特价' },
      { id: 'ms3', title: '意大利特级初榨橄榄油 500ml', image: PICTURE_IMAGES.oliveOil, price: 68, originalPrice: 128, groupPrice: 49.9, joined: 34, target: 80, endTime: now + 7200000, merchantName: '进口食品专营', tag: '限时抢购' },
    ],
    '预售': [
      { id: 'ys1', title: '阳澄湖大闸蟹 礼盒装 8只', image: PICTURE_IMAGES.cherries, price: 299, originalPrice: 499, groupPrice: 239, joined: 120, target: 200, endTime: now + 3 * 86400000, merchantName: '海鲜码头', tag: '预售定金' },
      { id: 'ys2', title: '纯羊毛围巾 冬季加厚保暖', image: PICTURE_IMAGES.scarf, price: 89, originalPrice: 199, groupPrice: 69, joined: 55, target: 100, endTime: now + 5 * 86400000, merchantName: '优选生鲜', tag: '预售专享' },
      { id: 'ys3', title: '进口澳洲牛排套餐 5片装', image: PICTURE_IMAGES.salmon, price: 198, originalPrice: 398, groupPrice: 158, joined: 200, target: 300, endTime: now + 7 * 86400000, merchantName: '进口食品专营', tag: '预售优惠' },
    ],
  };
}

const TAB_ICONS: Record<TabType, string> = {
  '拼团': '👥',
  '秒杀': '⚡',
  '预售': '📅',
};

function formatCountdown(endTime: number) {
  const diff = endTime - Date.now();
  if (diff <= 0) return { text: '已结束', ended: true };
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return {
    text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
    ended: false,
  };
}

export default function GroupBuyListPage() {
  const [activeTab, setActiveTab] = useState<TabType>('拼团');
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const data = useMemo(() => buildMock(), []);

  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, [activeTab]);

  const items = data[activeTab];
  const tabs: TabType[] = ['拼团', '秒杀', '预售'];

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/index/index' }).catch(() => {});
    });
  };

  const handleJoin = (item: GroupBuyItem) => {
    Taro.navigateTo({
      url: `/pages/group-detail/index?id=${encodeURIComponent(item.id)}`,
    }).catch(() => {});
  };

  return (
    <View className="gbl-page">
      <View className="gbl-header">
        {/* Tabs */}
        <View className="gbl-tabs">
          {tabs.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <View
                key={tab}
                className={`gbl-tabs__item ${isActive ? 'gbl-tabs__item--active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                <Text className="gbl-tabs__icon">{TAB_ICONS[tab]}</Text>
                <Text className={`gbl-tabs__label ${isActive ? 'gbl-tabs__label--active' : ''}`}>
                  {tab}
                </Text>
                {isActive && <View className="gbl-tabs__indicator" />}
              </View>
            );
          })}
        </View>
      </View>

      {/* List */}
      <View className="gbl-list">
        {loading ? (
          <View className="gbl-loading">
            <Text className="gbl-loading__icon">⟳</Text>
          </View>
        ) : (
          items.map((item) => {
            const cd = formatCountdown(item.endTime);
            // Use tick to keep memo dependency
            void tick;
            const left = Math.max(0, item.target - item.joined);
            const progress = Math.min(100, Math.round((item.joined / item.target) * 100));
            return (
              <View key={item.id} className="gbl-card">
                <View className="gbl-card__row">
                  <Image className="gbl-card__img" src={item.image} mode="aspectFill" />
                  <View className="gbl-card__info">
                    <View>
                      <View className="gbl-card__top">
                        <View className="gbl-card__tag">
                          <Text className="gbl-card__tag-text">{item.tag}</Text>
                        </View>
                        <Text className={`gbl-card__cd ${cd.ended ? 'gbl-card__cd--ended' : ''}`}>
                          {cd.ended ? '已结束' : `⏱ ${cd.text}`}
                        </Text>
                      </View>
                      <Text className="gbl-card__title">{item.title}</Text>
                    </View>
                    <View className="gbl-card__bottom">
                      <View className="gbl-card__price-wrap">
                        <Text className="gbl-card__yuan">¥</Text>
                        <Text className="gbl-card__price">{item.groupPrice}</Text>
                        <Text className="gbl-card__orig">¥{item.originalPrice}</Text>
                      </View>
                      <View className="gbl-card__cta" onClick={() => handleJoin(item)}>
                        <Text className="gbl-card__cta-text">去拼团</Text>
                      </View>
                    </View>
                  </View>
                </View>
                <View className="gbl-card__progress-wrap">
                  <View className="gbl-card__progress-meta">
                    <Text className="gbl-card__progress-text">已拼 {item.joined} 人</Text>
                    <Text className="gbl-card__progress-text">差 {left} 人成团</Text>
                  </View>
                  <View className="gbl-card__progress-bar">
                    <View
                      className="gbl-card__progress-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </View>
                </View>
              </View>
            );
          })
        )}
        <View className="gbl-list__pad" />
      </View>
    </View>
  );
}
