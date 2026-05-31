import { useState, useEffect } from 'react';
import { Text, View, Input, Button } from '@tarojs/components';
import Taro, { useRouter, useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import type { HelpSellConfig, HelpSellRelation } from '@/lib/types';
import './index.scss';

export default function HelpSellDetailPage() {
  const router = useRouter();
  const configId = router.params.configId || '';
  const [config, setConfig] = useState<HelpSellConfig | null>(null);
  const [myRelation, setMyRelation] = useState<HelpSellRelation | null>(null);
  const [customPrice, setCustomPrice] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    if (!configId) return;
    try {
      const data = await request<HelpSellConfig & { success?: boolean }>(
        `/api/help-sell/configs/by-id/${configId}`,
        { auth: false }
      );
      if (data && data.success !== false) {
        setConfig(data);
        if (data.commissionType === 'free_price') {
          setCustomPrice(String(data.minPrice || ''));
        }
      }
    } catch {
      setConfig(null);
    }

    const user = getCurrentUser();
    if (!user?.id) return;
    try {
      const res = await request<{ success: boolean; list: HelpSellRelation[] }>(
        `/api/help-sell/my-selling?userId=${encodeURIComponent(user.id)}`
      );
      const found = (res?.list || []).find(r => r.configId === configId);
      setMyRelation(found || null);
    } catch {
      setMyRelation(null);
    }
  };

  useDidShow(() => {
    fetchData();
  });

  useEffect(() => {
    fetchData();
  }, [configId]);

  const onJoin = async () => {
    const user = getCurrentUser();
    if (!user?.id) {
      Taro.navigateTo({ url: '/pages/login/index' });
      return;
    }
    if (!config) return;
    if (config.commissionType === 'free_price') {
      const px = Number(customPrice);
      if (!px || px < Number(config.minPrice)) {
        Taro.showToast({ title: `价格不能低于¥${config.minPrice}`, icon: 'none' });
        return;
      }
    }
    setSubmitting(true);
    try {
      await request('/api/help-sell/join', {
        method: 'POST',
        data: {
          configId,
          sellerUserId: user.id,
          customPrice: config.commissionType === 'free_price' ? Number(customPrice) : 0
        }
      });
      Taro.showToast({ title: '加入成功', icon: 'success' });
      fetchData();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '加入失败', icon: 'none' });
    }
    setSubmitting(false);
  };

  const onQuit = async () => {
    if (!myRelation) return;
    const res = await Taro.showModal({ title: '确定退出帮卖？', content: '退出后将无法继续获得佣金' });
    if (!res.confirm) return;
    try {
      await request(`/api/help-sell/quit/${myRelation.id}`, { method: 'DELETE' });
      Taro.showToast({ title: '已退出', icon: 'success' });
      setMyRelation(null);
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '退出失败', icon: 'none' });
    }
  };

  if (!config) {
    return (
      <View className='help-sell-detail'>
        <View className='help-sell-detail__hero'>
          <Text className='help-sell-detail__title'>加载中...</Text>
        </View>
      </View>
    );
  }

  const commissionDesc =
    config.commissionType === 'percent'
      ? `按订单金额 ${(Number(config.commissionRate) * 100).toFixed(0)}% 提佣`
      : config.commissionType === 'free_price'
      ? `自由定价，差价为佣金（底价¥${Number(config.minPrice).toFixed(2)}）`
      : `每单固定佣金 ¥${Number(config.commissionAmount).toFixed(2)}`;

  return (
    <View className='help-sell-detail'>
      <View className='help-sell-detail__hero'>
        <Text className='help-sell-detail__title'>{config.title || config.productName || '团购商品'}</Text>
        <View className='help-sell-detail__price-row'>
          <Text className='help-sell-detail__price'>¥{Number(config.groupPrice || 0).toFixed(2)}</Text>
          <Text className='help-sell-detail__price-label'>团购价</Text>
        </View>
      </View>

      <View className='help-sell-detail__card'>
        <Text className='help-sell-detail__card-title'>佣金说明</Text>
        <View className='help-sell-detail__commission-tip'>{commissionDesc}</View>
      </View>

      <View className='help-sell-detail__card'>
        <Text className='help-sell-detail__card-title'>帮卖详情</Text>
        <View className='help-sell-detail__row'>
          <Text className='help-sell-detail__row-label'>已加入帮卖</Text>
          <Text className='help-sell-detail__row-value'>
            {config.currentSellers}{config.maxSellers > 0 ? `/${config.maxSellers}` : ''} 人
          </Text>
        </View>
        {config.commissionType === 'free_price' && (
          <View className='help-sell-detail__row'>
            <Text className='help-sell-detail__row-label'>底价</Text>
            <Text className='help-sell-detail__row-value'>¥{Number(config.minPrice).toFixed(2)}</Text>
          </View>
        )}
      </View>

      {!myRelation && config.commissionType === 'free_price' && (
        <View className='help-sell-detail__card'>
          <Text className='help-sell-detail__card-title'>设置我的售价</Text>
          <View className='help-sell-detail__price-input'>
            <Input
              type='digit'
              placeholder={`不低于 ¥${config.minPrice}`}
              value={customPrice}
              onInput={(e: any) => setCustomPrice(e.detail.value)}
            />
          </View>
        </View>
      )}

      {myRelation && (
        <View className='help-sell-detail__card'>
          <Text className='help-sell-detail__card-title'>我的帮卖战绩</Text>
          <View className='help-sell-detail__row'>
            <Text className='help-sell-detail__row-label'>已售订单</Text>
            <Text className='help-sell-detail__row-value'>{myRelation.totalOrders} 单</Text>
          </View>
          <View className='help-sell-detail__row'>
            <Text className='help-sell-detail__row-label'>累计销售</Text>
            <Text className='help-sell-detail__row-value'>¥{Number(myRelation.totalSales).toFixed(2)}</Text>
          </View>
          <View className='help-sell-detail__row'>
            <Text className='help-sell-detail__row-label'>累计佣金</Text>
            <Text className='help-sell-detail__row-value'>¥{Number(myRelation.totalCommission).toFixed(2)}</Text>
          </View>
        </View>
      )}

      <View className='help-sell-detail__action-bar'>
        {myRelation ? (
          <>
            <Button className='help-sell-detail__btn help-sell-detail__btn--quit' onClick={onQuit}>
              退出帮卖
            </Button>
            <Button
              className='help-sell-detail__btn help-sell-detail__btn--primary'
              openType='share'
            >
              分享给好友
            </Button>
          </>
        ) : (
          <Button
            className='help-sell-detail__btn help-sell-detail__btn--primary'
            disabled={submitting}
            onClick={onJoin}
          >
            {submitting ? '提交中...' : '立即加入帮卖'}
          </Button>
        )}
      </View>
    </View>
  );
}
