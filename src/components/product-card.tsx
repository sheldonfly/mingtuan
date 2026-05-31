import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { Button, Image, Text, View } from '@tarojs/components';
import { go, MiniAvatar, MockImage, Badge } from './page-shell';
import type { MiniProduct } from '@/lib/mock';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import { isMerchantSubscribed, toggleMerchantSubscription } from '@/lib/subscriptions';

function parseCount(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;
  const text = value.trim();
  if (!text) return 0;
  if (text.endsWith('万')) {
    const num = Number(text.slice(0, -1));
    return Number.isFinite(num) ? Math.round(num * 10000) : 0;
  }
  const num = Number(text.replace(/,/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function formatCount(value: unknown) {
  const count = parseCount(value);
  if (count >= 10000) {
    const text = (count / 10000).toFixed(1).replace(/\.0$/, '');
    return `${text}万`;
  }
  return String(count);
}

function parseList(value: unknown) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  if (value.includes('||')) return value.split('||').map((item) => item.trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [value];
  }
}

export function ProductCard({
  product,
  compact = false,
  index = 0,
  subscriptionRefreshKey = 0
}: {
  product: MiniProduct;
  compact?: boolean;
  index?: number;
  subscriptionRefreshKey?: number;
}) {
  const merchantId = product.merchantId || `merchant:${product.merchant}`;
  const [subscribed, setSubscribed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const merchantAvatar = product.merchantAvatar ? resolveImage(product.merchantAvatar) : '';
  const realImages = (product.images && product.images.length > 0 ? product.images : product.image ? [product.image] : [])
    .filter(Boolean)
    .map(resolveImage);
  const imageLabels = compact ? [product.imageLabel] : [product.imageLabel, product.category, '精选'];
  const cardImages = compact ? realImages.slice(0, 1) : realImages.slice(0, 3);
  const detailId = product.groupBuyId || product.id;
  const joinedCount = Math.max(parseCount(product.groupCurrentSize), parseCount(product.followerCount));
  const viewerCount = parseCount(product.viewerCount);
  const followerAvatars = parseList(product.followerAvatars).map(resolveImage);
  const followerDisplayNames = parseList(product.followerNames);
  const followerPreviewCount = Math.min(3, joinedCount, Math.max(followerAvatars.length, followerDisplayNames.length));
  const priceText = product.price % 1 === 0 ? product.price.toFixed(0) : product.price.toFixed(1);
  const originText =
    product.originalPrice % 1 === 0 ? product.originalPrice.toFixed(0) : product.originalPrice.toFixed(1);

  useEffect(() => {
    setSubscribed(isMerchantSubscribed(merchantId));
  }, [merchantId, subscriptionRefreshKey]);

  const onSubscribe = async (event: any) => {
    event.stopPropagation();
    if (submitting) return;
    setSubmitting(true);
    const user = getCurrentUser();
    const next = await toggleMerchantSubscription(
      { id: merchantId, name: product.merchant, avatar: merchantAvatar },
      user?.id || 'u1'
    );
    setSubscribed(next);
    setSubmitting(false);
    Taro.showToast({ title: next ? '已订阅' : '已取消订阅', icon: 'none' });
  };

  return (
    <View
      className={`mt-card product-card${compact ? ' compact' : ''}`}
      style={{ animationDelay: `${index * 50}ms` }}
      onClick={() => go(`/pages/group-detail/index?id=${detailId}`)}
    >
      <View className="product-merchant-row">
        <MiniAvatar label={product.merchant} src={merchantAvatar} />
        <View className="product-merchant-copy">
          <Text className="merchant-name">{product.merchant}</Text>
          <View className="merchant-tags">
            <Badge>{product.category}</Badge>
            <Badge tone="gray">产地直达</Badge>
          </View>
        </View>
        <Button
          className={`subscribe-btn${subscribed ? ' is-subscribed' : ''}`}
          loading={submitting}
          onClick={onSubscribe}
        >
          {subscribed ? '已订阅' : '订阅'}
        </Button>
      </View>
      <View className="hairline" />
      <View className="product-body">
        <Text className="product-title">{product.name}</Text>
        <View className="product-tags">
          <Text>{product.tag}</Text>
          <Text>坏果包赔</Text>
        </View>
        <View className="price-row">
          <Text className="price-symbol">¥</Text>
          <Text className="price">{priceText}</Text>
          <Text className="strike">¥{originText}</Text>
        </View>
        {!compact && (
          <View className="product-image-grid">
            {cardImages.length > 0
              ? cardImages.map((img, i) => (
                <View key={`${img}-${i}`} className="mock-image medium">
                  <Image className="mock-img" src={img} mode="aspectFill" />
                </View>
              ))
              : imageLabels.map((label) => (
                <MockImage key={label} label={label} size="medium" />
              ))}
          </View>
        )}
        {compact && (
          <View className="compact-product-row">
            {cardImages[0] ? (
              <View className="mock-image small">
                <Image className="mock-img" src={cardImages[0]} mode="aspectFill" />
              </View>
            ) : (
              <MockImage label={product.imageLabel} size="small" />
            )}
            <Text className="product-desc">{product.desc}</Text>
          </View>
        )}
        <View className="product-footer">
          {followerPreviewCount > 0 && (
            <View className="follower-stack">
              {Array.from({ length: followerPreviewCount }).map((_, i) => (
                <MiniAvatar
                  key={`${followerAvatars[i] || followerDisplayNames[i] || i}-${i}`}
                  label={followerDisplayNames[i] || '用户'}
                  src={followerAvatars[i] || ''}
                  tone={(['orange', 'amber', 'blue'] as const)[i] || 'orange'}
                />
              ))}
            </View>
          )}
          <Text className="product-meta">{formatCount(joinedCount)} 人跟团 · {formatCount(viewerCount)} 人看过</Text>
          <Button
            className="gradient-pill"
            onClick={(event) => {
              event.stopPropagation();
              go(`/pages/group-detail/index?id=${detailId}`);
            }}
          >
            去跟团 ›
          </Button>
        </View>
      </View>
    </View>
  );
}
