import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import { useDidShow } from '@tarojs/taro';
import { safeRequest } from '@/lib/api';
import { consumeHomeRefreshRequest } from '@/lib/home-refresh';
import { tasks as mockTasks, type MiniProduct, type MiniTask } from '@/lib/mock';
import { normalizeTasks } from '@/lib/task-utils';
import { ProductCard } from '@/components/product-card';
import { TaskCard } from '@/components/task-card';
import type { NormalizedTask } from '@/lib/types';
import './index.scss';

type TopTab = '全部' | '最新';

const categories = [
  { id: 'all', name: '综合' },
  { id: '生鲜', name: '生鲜' },
  { id: '食品', name: '食品' },
  { id: '服饰', name: '服饰' },
  { id: '百货', name: '百货' },
  { id: '其他', name: '其他' }
];

type ApiProduct = {
  id?: string;
  groupBuyId?: string;
  group_buy_id?: string;
  name?: string;
  description?: string;
  desc?: string;
  category?: string;
  categoryTag?: string;
  price?: number | string;
  originalPrice?: number | string;
  images?: string[] | string;
  merchant?: { id?: string; name?: string; avatar?: string; intro?: string };
  merchantId?: string;
  merchantName?: string;
  merchantAvatar?: string;
  merchantIntro?: string;
  followerCount?: number | string;
  viewerCount?: number | string;
  groupCurrentSize?: number | string;
  followerAvatars?: string[] | string;
  followerNames?: string[] | string;
  tags?: string[] | string;
};

type HomePayload = {
  tasks?: unknown;
  products?: unknown;
  data?: {
    tasks?: unknown;
    products?: unknown;
  };
};

function firstTag(value: unknown, fallback: string) {
  if (Array.isArray(value) && value.length > 0) return String(value[0]);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length > 0) return String(parsed[0]);
    } catch {
      return value;
    }
  }
  return fallback;
}

function imageLabelFor(product: ApiProduct) {
  const name = product.name || '';
  if (name.includes('草莓')) return '草莓';
  if (name.includes('车厘子')) return '车厘子';
  if (name.includes('欧包') || name.includes('面包')) return '欧包';
  if (name.includes('三文鱼')) return '三文鱼';
  if (name.includes('抹茶')) return '抹茶';
  if (name.includes('苹果')) return '苹果';
  return product.category || product.categoryTag || '精选';
}

function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [value];
  }
}

function parseDelimitedList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  if (value.includes('||')) return value.split('||').map((item) => item.trim()).filter(Boolean);
  return parseStringList(value);
}

function normalizeProducts(data: unknown): MiniProduct[] {
  const rows = Array.isArray(data)
    ? data
    : ((data as { products?: ApiProduct[]; data?: { products?: ApiProduct[] } | ApiProduct[] } | null)?.products ||
      (Array.isArray((data as { data?: unknown } | null)?.data)
        ? (data as { data?: ApiProduct[] }).data
        : (data as { data?: { products?: ApiProduct[] } } | null)?.data?.products) ||
      []);

  return rows.map((item, index) => {
    const product = item as ApiProduct;
    const category = product.category || product.categoryTag || '其他';
    const images = parseStringList(product.images);
    const merchant = product.merchant || {};
    return {
      id: String(product.id || `db-product-${index}`),
      groupBuyId: String(product.groupBuyId || product.group_buy_id || ''),
      name: String(product.name || '未命名商品'),
      desc: String(product.description || product.desc || '暂无商品说明'),
      category,
      price: Number(product.price || 0),
      originalPrice: Number(product.originalPrice || product.price || 0),
      merchant: String(merchant.name || product.merchantName || '平台商家'),
      merchantId: String(merchant.id || product.merchantId || ''),
      merchantAvatar: String(merchant.avatar || product.merchantAvatar || ''),
      merchantIntro: String(merchant.intro || product.merchantIntro || ''),
      followerCount: Number(product.followerCount || 0),
      viewerCount: product.viewerCount || 0,
      groupCurrentSize: Number(product.groupCurrentSize || 0),
      followerAvatars: parseDelimitedList(product.followerAvatars),
      followerNames: parseDelimitedList(product.followerNames),
      tag: firstTag(product.tags, '数据库商品'),
      imageLabel: imageLabelFor(product),
      image: images[0] || '',
      images
    };
  }).filter((product) => product.id && product.name);
}

export default function HomePage() {
  const [topTab, setTopTab] = useState<TopTab>('全部');
  const [selected, setSelected] = useState<string>('all');
  const loading = false;
  const [tasks, setTasks] = useState<(MiniTask | NormalizedTask)[]>(mockTasks);
  const [products, setProducts] = useState<MiniProduct[]>([]);
  const [subscriptionRefreshKey, setSubscriptionRefreshKey] = useState(0);

  const loadHome = useCallback(async () => {
    const homeData = await safeRequest<HomePayload>('/api/home', { auth: false, timeout: 5000 });
    const payload = homeData?.data || homeData;
    const remoteTasks = payload ? normalizeTasks(payload.tasks || payload) : [];
    const remoteProducts = payload ? normalizeProducts(payload.products || payload) : [];
    if (payload) {
      setTasks(remoteTasks);
      setProducts(remoteProducts);
    }
  }, []);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  useDidShow(() => {
    if (consumeHomeRefreshRequest()) {
      setTopTab('全部');
      setSelected('all');
    }
    setSubscriptionRefreshKey((value) => value + 1);
    void loadHome();
  });

  const filteredProducts =
    selected === 'all'
      ? products
      : products.filter((p) => p.category === selected);

  const displayedProducts =
    topTab === '最新' ? [...filteredProducts].reverse() : filteredProducts;

  const displayedTasks = selected === 'all' || selected === '其他' ? tasks : [];

  return (
    <View className="home">
      <View className="home__header">
        <View className="home__top-tabs">
          <View className="home__top-tabs-list">
            {(['全部', '最新'] as TopTab[]).map((tab) => (
              <View
                key={tab}
                className={`home__top-tab${topTab === tab ? ' is-active' : ''}`}
                onClick={() => setTopTab(tab)}
              >
                <Text className="home__top-tab-text">{tab}</Text>
                {topTab === tab && <View className="home__top-tab-bar" />}
              </View>
            ))}
          </View>
        </View>
      </View>

      {topTab === '全部' && (
        <View className="home__categories">
          <ScrollView className="home__categories-scroll" scrollX>
            {categories.map((cat) => (
              <View
                key={cat.id}
                className={`home__category-pill${selected === cat.id ? ' is-active' : ''}`}
                onClick={() => setSelected(cat.id)}
              >
                <Text>{cat.name}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <ScrollView
        className="home__scroll"
        scrollY
      >
        {loading && (
          <View className="home__loading">
            <Text>加载中…</Text>
          </View>
        )}

        {!loading &&
          displayedTasks.map((task, idx) => (
            <TaskCard key={task.id} task={task} index={idx} />
          ))}

        {!loading && displayedTasks.length > 0 && displayedProducts.length > 0 && (
          <View className="home__divider">
            <View className="home__divider-line" />
            <Text className="home__divider-text">好物推荐</Text>
            <View className="home__divider-line" />
          </View>
        )}

        {!loading &&
          displayedProducts.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              index={idx}
              subscriptionRefreshKey={subscriptionRefreshKey}
            />
          ))}

        {!loading && displayedProducts.length === 0 && displayedTasks.length === 0 && (
          <View className="home__empty">
            <View className="home__empty-icon">
              <Text>🛒</Text>
            </View>
            <Text className="home__empty-text">暂无商品</Text>
          </View>
        )}

        <View className="home__bottom-spacer" />
      </ScrollView>
    </View>
  );
}
