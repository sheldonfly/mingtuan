import { Button, Text, View } from '@tarojs/components';
import { go, MiniAvatar, MockImage, Badge } from './page-shell';
import type { MiniOrder } from '@/lib/mock';

const statusToneMap: Record<string, 'orange' | 'green' | 'violet' | 'blue' | 'gray'> = {
  待付款: 'orange',
  已完成: 'green',
  售后中: 'violet',
  待发货: 'blue'
};

export function OrderCard({ order }: { order: MiniOrder }) {
  const tone = statusToneMap[order.status] || 'blue';
  return (
    <View className="mt-card order-card" onClick={() => go(`/pages/order-detail/index?id=${order.id}`)}>
      <View className="order-header">
        <View>
          <Text className="order-number">跟团号：{order.id.toUpperCase()}2026</Text>
          <Text className="order-date">{order.date}</Text>
        </View>
        <Badge tone={tone}>{order.status}</Badge>
      </View>
      <View className="hairline" />
      <View className="merchant-mini-row">
        <MiniAvatar label={order.merchant} />
        <Text>{order.merchant}</Text>
      </View>
      <View className="order-product">
        <MockImage label={order.imageLabel} size="small" />
        <View className="product-info">
          <Text className="product-title">{order.productName}</Text>
          <Text className="product-desc">默认规格 · x{order.quantity}</Text>
        </View>
        <View className="order-price">
          <Text className="order-amount">¥{order.price.toFixed(1)}</Text>
          <Text className="product-desc">×{order.quantity}</Text>
        </View>
      </View>
      <View className="order-actions">
        <Button
          className="outline-pill"
          onClick={(event) => {
            event.stopPropagation();
            go('/pages/logistics/index');
          }}
        >
          更多
        </Button>
        <Button
          className="gradient-pill"
          onClick={(event) => {
            event.stopPropagation();
            go(order.status === '待付款' ? `/pages/order-detail/index?id=${order.id}` : '/pages/after-sale-apply/index');
          }}
        >
          {order.status === '待付款' ? '去支付' : '再来一单'}
        </Button>
      </View>
    </View>
  );
}
