import { useEffect, useState } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface BrowseItem {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  merchantName: string;
}

const MOCK_ITEMS: BrowseItem[] = [
  { id: '1', productId: 'p1', productName: '丹东99草莓 1盒装', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/strawberry.png', price: 49.9, merchantName: '甜蜜农场' },
  { id: '2', productId: 'p2', productName: '挪威三文鱼 约1.2kg', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/salmon.png', price: 128.0, merchantName: '海鲜直送' },
  { id: '3', productId: 'p3', productName: '手工欧包 全麦酸种', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/bread.png', price: 38.0, merchantName: '面包工坊' },
  { id: '4', productId: 'p4', productName: '日本宇治抹茶粉', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/matcha.png', price: 45.9, merchantName: '日式优选' },
  { id: '5', productId: 'p5', productName: '新疆冰糖心苹果 5斤', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/apples.png', price: 34.9, merchantName: '新疆直邮' },
  { id: '6', productId: 'p6', productName: '古法红糖姜茶 独立袋', productImage: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/matcha.png', price: 28.0, merchantName: '茶品精选' }
];

function formatPrice(price: number) {
  return price % 1 === 0 ? price.toFixed(0) : price.toFixed(1);
}

export default function BrowseHistoryPage() {
  const [currentUser] = useState(getCurrentUser());
  const [items, setItems] = useState<BrowseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const loadHistory = async () => {
      setLoading(true);
      try {
        const data = await request<BrowseItem[]>(`/api/browse-history?userId=${currentUser?.id || 'u1'}`, { auth: false });
        if (Array.isArray(data) && data.length > 0) {
          setItems(data);
        } else {
          setItems(MOCK_ITEMS);
        }
      } catch {
        setItems(MOCK_ITEMS);
      }
      setLoading(false);
    };
    loadHistory();
  }, []);

  const handleClear = async () => {
    setClearing(true);
    try {
      await request(`/api/browse-history/clear?userId=${currentUser?.id || 'u1'}`, { method: 'DELETE', auth: false });
    } catch { /* ignore */ }
    setItems([]);
    setClearing(false);
  };

  return (
    <View className='bh-page'>

      <ScrollView scrollY className='bh-scroll'>
        {items.length > 0 && (
          <View className='bh-clear-row'>
            <View
              className={`bh-clear-btn ${clearing ? 'bh-clear-btn--loading' : ''}`}
              onClick={() => !clearing && handleClear()}
            >
              <Text>🗑 {clearing ? '清空中…' : '清空记录'}</Text>
            </View>
          </View>
        )}

        {loading ? (
          <View className='bh-grid'>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <View key={i} className='bh-skel-card'>
                <View className='bh-skel-img' />
                <View className='bh-skel-body'>
                  <View className='bh-skel-line' />
                  <View className='bh-skel-line bh-skel-line--short' />
                </View>
              </View>
            ))}
          </View>
        ) : items.length === 0 ? (
          <View className='bh-empty'>
            <Text className='bh-empty__icon'>🕐</Text>
            <Text className='bh-empty__title'>暂无浏览记录</Text>
            <Text className='bh-empty__sub'>快去看看有什么好物吧~</Text>
          </View>
        ) : (
          <View className='bh-grid'>
            {items.map(item => (
              <View key={item.id} className='bh-card'>
                <View className='bh-card__img-wrap'>
                  <Image className='bh-card__img' src={item.productImage} mode='aspectFill' />
                </View>
                <View className='bh-card__body'>
                  <Text className='bh-card__name'>{item.productName}</Text>
                  <View className='bh-card__price-row'>
                    <Text className='bh-card__price-sym'>¥</Text>
                    <Text className='bh-card__price'>{formatPrice(item.price)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        <View className='bh-spacer' />
      </ScrollView>
    </View>
  );
}
