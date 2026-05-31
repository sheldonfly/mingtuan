import { useState } from 'react';
import { Text, View, Button } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import { back } from '@/components/page-shell';
import './index.scss';

type PointProduct = {
  id: string;
  name: string;
  description?: string;
  image?: string;
  pointsNeeded: number;
  price: number | string;
  stock: number;
  status: string;
};

type PointExchange = {
  id: string;
  productName?: string;
  pointsUsed: number;
  status: string;
  createdAt?: string;
};

const ICON_MAP: Record<string, string> = {
  '红包': '🧧',
  '优惠券': '🎫',
  '商品': '🎁',
  '积分': '⭐'
};

function pickIcon(name: string): string {
  if (!name) return '🎁';
  for (const key of Object.keys(ICON_MAP)) {
    if (name.includes(key)) return ICON_MAP[key];
  }
  return '🎁';
}

export default function PointsMallPage() {
  const [balance, setBalance] = useState(0);
  const [products, setProducts] = useState<PointProduct[]>([]);
  const [history, setHistory] = useState<PointExchange[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const fetchAll = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    try {
      const [bRes, pRes, hRes] = await Promise.all([
        request<{ success: boolean; balance: number }>(
          `/api/marketing/points/balance?userId=${user.id}`
        ),
        request<{ success: boolean; list: PointProduct[] }>(
          `/api/marketing/points/products`,
          { auth: false }
        ),
        request<{ success: boolean; list: PointExchange[] }>(
          `/api/marketing/points/history?userId=${user.id}`
        )
      ]);
      setBalance(Number(bRes?.balance || 0));
      setProducts(Array.isArray(pRes?.list) ? pRes.list : []);
      setHistory(Array.isArray(hRes?.list) ? hRes.list : []);
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '加载失败', icon: 'none' });
    }
  };

  useDidShow(() => {
    fetchAll();
  });

  const product = confirmId ? products.find((p) => p.id === confirmId) : null;

  const onExchange = async () => {
    if (!product) return;
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (balance < product.pointsNeeded) {
      Taro.showToast({ title: '积分不足', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string; remaining?: number }>(
        `/api/marketing/points/exchange`,
        {
          method: 'POST',
          data: { userId: user.id, productId: product.id, addressSnapshot: '' }
        }
      );
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '兑换失败', icon: 'none' });
        return;
      }
      Taro.showToast({ title: '兑换成功', icon: 'success' });
      setConfirmId(null);
      fetchAll();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '兑换失败', icon: 'none' });
    }
  };

  const statusLabel = (s: string): string => {
    if (s === 'pending') return '待发放';
    if (s === 'shipped') return '已发放';
    if (s === 'completed') return '已完成';
    return s;
  };

  return (
    <View className='points-mall'>
      <View className='points-mall__hero'>
        <Text className='points-mall__balance-label'>我的积分</Text>
        <Text className='points-mall__balance'>{balance}</Text>
        <View className='points-mall__hero-actions'>
          <Button
            className='points-mall__hero-btn'
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? '收起记录' : '兑换记录'}
          </Button>
          <Button className='points-mall__hero-btn' onClick={back}>
            返回
          </Button>
        </View>
      </View>

      <View className='points-mall__tip'>
        消费、签到、邀请好友均可获得积分，积分用于兑换好物
      </View>

      {showHistory && (
        <View className='points-mall__history'>
          <Text className='points-mall__history-title'>兑换记录</Text>
          {history.length === 0 ? (
            <Text className='points-mall__empty'>暂无记录</Text>
          ) : (
            history.map((h) => (
              <View key={h.id} className='points-mall__history-row'>
                <View style={{ flex: 1 }}>
                  <Text className='points-mall__history-name'>
                    {h.productName || '商品'}
                  </Text>
                  <Text className='points-mall__history-status'>
                    {statusLabel(h.status)} · {(h.createdAt || '').slice(0, 16)}
                  </Text>
                </View>
                <Text className='points-mall__history-points'>
                  -{h.pointsUsed}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      <Text className='points-mall__grid-title'>精选好物</Text>

      <View className='points-mall__grid'>
        {products.length === 0 ? (
          <Text className='points-mall__empty' style={{ width: '100%' }}>
            暂无可兑换商品
          </Text>
        ) : (
          products.map((p) => {
            const enough = balance >= p.pointsNeeded;
            const inStock = p.stock > 0;
            return (
              <View key={p.id} className='points-mall__item'>
                <View className='points-mall__item-icon'>
                  <Text>{pickIcon(p.name)}</Text>
                </View>
                <Text className='points-mall__item-name'>{p.name}</Text>
                <View className='points-mall__item-meta'>
                  <Text className='points-mall__item-points'>
                    {p.pointsNeeded}积分
                  </Text>
                  <Text className='points-mall__item-stock'>
                    剩{p.stock}
                  </Text>
                </View>
                <Button
                  className={`points-mall__item-btn ${
                    enough && inStock ? '' : 'points-mall__item-btn--disabled'
                  }`}
                  onClick={() => {
                    if (!inStock) {
                      Taro.showToast({ title: '已售罄', icon: 'none' });
                      return;
                    }
                    if (!enough) {
                      Taro.showToast({ title: '积分不足', icon: 'none' });
                      return;
                    }
                    setConfirmId(p.id);
                  }}
                >
                  {!inStock ? '已售罄' : enough ? '立即兑换' : '积分不足'}
                </Button>
              </View>
            );
          })
        )}
      </View>

      {product && (
        <View className='points-mall__modal-mask'>
          <View className='points-mall__modal'>
            <Text className='points-mall__modal-title'>确认兑换</Text>
            <Text className='points-mall__modal-text'>
              {product.name}{'\n'}
              将消耗 {product.pointsNeeded} 积分{'\n'}
              当前余额 {balance} 积分
            </Text>
            <View className='points-mall__modal-actions'>
              <Button
                className='points-mall__modal-btn points-mall__modal-btn--cancel'
                onClick={() => setConfirmId(null)}
              >
                取消
              </Button>
              <Button
                className='points-mall__modal-btn points-mall__modal-btn--ok'
                onClick={onExchange}
              >
                确认兑换
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
