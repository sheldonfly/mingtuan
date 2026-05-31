import { useState, useEffect } from 'react';
import { Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { go } from '@/components/page-shell';
import type { HelpSellConfig, HelpSellRelation, HelpSellCommission } from '@/lib/types';
import './index.scss';

type TabKey = 'selling' | 'configs' | 'commissions';

type Stats = {
  seller?: { totalSettled?: number; totalPending?: number; totalOrders?: number };
  owner?: { totalSellers?: number; totalSales?: number; totalPaid?: number };
};

const TABS: { key: TabKey; label: string }[] = [
  { key: 'selling', label: '我在帮卖' },
  { key: 'configs', label: '我的开团' },
  { key: 'commissions', label: '佣金记录' }
];

export default function HelpSellCenterPage() {
  const [tab, setTab] = useState<TabKey>('selling');
  const [stats, setStats] = useState<Stats>({});
  const [selling, setSelling] = useState<HelpSellRelation[]>([]);
  const [configs, setConfigs] = useState<HelpSellConfig[]>([]);
  const [commissions, setCommissions] = useState<HelpSellCommission[]>([]);

  const fetchAll = async () => {
    const user = getCurrentUser();
    if (!user?.id) {
      Taro.navigateTo({ url: '/pages/login/index' });
      return;
    }
    const uid = encodeURIComponent(user.id);
    try {
      const s = await request<Stats & { success: boolean }>(`/api/help-sell/stats?userId=${uid}`);
      setStats(s || {});
    } catch {}
    try {
      const r1 = await request<{ list: HelpSellRelation[] }>(`/api/help-sell/my-selling?userId=${uid}`);
      setSelling(r1?.list || []);
    } catch {}
    try {
      const r2 = await request<{ list: HelpSellConfig[] }>(`/api/help-sell/my-configs?userId=${uid}`);
      setConfigs(r2?.list || []);
    } catch {}
    try {
      const r3 = await request<{ list: HelpSellCommission[] }>(`/api/help-sell/commissions?userId=${uid}`);
      setCommissions(r3?.list || []);
    } catch {}
  };

  useDidShow(() => {
    fetchAll();
  });

  useEffect(() => {
    fetchAll();
  }, []);

  return (
    <View className='help-sell-center'>
      <View className='help-sell-center__hero'>
        <Text className='help-sell-center__title'>帮卖中心</Text>
        <View className='help-sell-center__stats'>
          <View className='help-sell-center__stat'>
            <Text className='help-sell-center__stat-num'>
              ¥{Number(stats.seller?.totalPending || 0).toFixed(2)}
            </Text>
            <Text className='help-sell-center__stat-label'>待结算佣金</Text>
          </View>
          <View className='help-sell-center__stat'>
            <Text className='help-sell-center__stat-num'>
              ¥{Number(stats.seller?.totalSettled || 0).toFixed(2)}
            </Text>
            <Text className='help-sell-center__stat-label'>已结算佣金</Text>
          </View>
          <View className='help-sell-center__stat'>
            <Text className='help-sell-center__stat-num'>
              {Number(stats.seller?.totalOrders || 0)}
            </Text>
            <Text className='help-sell-center__stat-label'>累计订单</Text>
          </View>
        </View>
      </View>

      <View className='help-sell-center__tabs'>
        {TABS.map(t => (
          <View
            key={t.key}
            className={`help-sell-center__tab ${tab === t.key ? 'help-sell-center__tab--active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            <Text>{t.label}</Text>
          </View>
        ))}
      </View>

      <View className='help-sell-center__list'>
        {tab === 'selling' &&
          (selling.length === 0 ? (
            <View className='help-sell-center__empty'>暂无帮卖记录，去 帮卖广场 找货</View>
          ) : (
            selling.map(r => (
              <View
                key={r.id}
                className='help-sell-center__item'
                onClick={() => go(`/pages/help-sell-detail/index?configId=${r.configId}`)}
              >
                <View className='help-sell-center__item-row'>
                  <Text className='help-sell-center__item-title'>{r.title || '团购商品'}</Text>
                  <Text className='help-sell-center__item-amount'>¥{Number(r.totalCommission).toFixed(2)}</Text>
                </View>
                <View className='help-sell-center__item-meta'>
                  <Text>{r.totalOrders} 单 · 销售 ¥{Number(r.totalSales).toFixed(2)}</Text>
                  <Text>{r.status === 'active' ? '帮卖中' : '已退出'}</Text>
                </View>
              </View>
            ))
          ))}

        {tab === 'configs' &&
          (configs.length === 0 ? (
            <View className='help-sell-center__empty'>还未开启过帮卖，编辑团购可设置</View>
          ) : (
            configs.map(c => (
              <View
                key={c.id}
                className='help-sell-center__item'
                onClick={() => go(`/pages/help-sell-detail/index?configId=${c.id}`)}
              >
                <View className='help-sell-center__item-row'>
                  <Text className='help-sell-center__item-title'>{c.title || c.productName || '团购商品'}</Text>
                  <Text className='help-sell-center__item-amount'>{c.currentSellers} 人</Text>
                </View>
                <View className='help-sell-center__item-meta'>
                  <Text>
                    {c.commissionType === 'percent'
                      ? `按比例 ${(Number(c.commissionRate) * 100).toFixed(0)}%`
                      : c.commissionType === 'free_price'
                      ? `自由定价 底¥${Number(c.minPrice).toFixed(2)}`
                      : `固定 ¥${Number(c.commissionAmount).toFixed(2)}/单`}
                  </Text>
                  <Text>{c.status === 'active' ? '招募中' : '已停用'}</Text>
                </View>
              </View>
            ))
          ))}

        {tab === 'commissions' &&
          (commissions.length === 0 ? (
            <View className='help-sell-center__empty'>暂无佣金记录</View>
          ) : (
            commissions.map(c => (
              <View key={c.id} className='help-sell-center__item'>
                <View className='help-sell-center__item-row'>
                  <Text className='help-sell-center__item-title'>订单 {String(c.orderId).slice(-6)}</Text>
                  <Text className='help-sell-center__item-amount'>+¥{Number(c.commissionAmount).toFixed(2)}</Text>
                </View>
                <View className='help-sell-center__item-meta'>
                  <Text>订单金额 ¥{Number(c.orderAmount).toFixed(2)}</Text>
                  <Text>
                    {c.status === 'settled' ? '已结算' : c.status === 'cancelled' ? '已取消' : '待结算'}
                  </Text>
                </View>
              </View>
            ))
          ))}
      </View>
    </View>
  );
}
