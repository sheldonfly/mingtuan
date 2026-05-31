import { useState } from 'react';
import { Button, Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { products as mockProducts, type MiniProduct } from '@/lib/mock';
import { ProductCard } from '@/components/product-card';
import { back, getMockImage } from '@/components/page-shell';
import './index.scss';

type CartItem = {
  productId: string;
  name: string;
  desc: string;
  merchant: string;
  price: number;
  originalPrice: number;
  imageLabel: string;
  spec: string;
  quantity: number;
  checked: boolean;
};

const initialCart: CartItem[] = mockProducts.slice(0, 3).map((p: MiniProduct, i) => ({
  productId: p.id,
  name: p.name,
  desc: p.desc,
  merchant: p.merchant,
  price: p.price,
  originalPrice: p.originalPrice,
  imageLabel: p.imageLabel,
  spec: '默认规格',
  quantity: i === 0 ? 2 : 1,
  checked: true
}));

export default function CartPage() {
  const [cart, setCart] = useState<CartItem[]>(initialCart);
  const [recommend] = useState<MiniProduct[]>(mockProducts);

  const toggleCheck = (id: string) =>
    setCart((prev) => prev.map((it) => (it.productId === id ? { ...it, checked: !it.checked } : it)));

  const updateQty = (id: string, delta: number) =>
    setCart((prev) =>
      prev.map((it) =>
        it.productId === id ? { ...it, quantity: Math.max(1, it.quantity + delta) } : it
      )
    );

  const removeItem = (id: string) =>
    setCart((prev) => prev.filter((it) => it.productId !== id));

  const allChecked = cart.length > 0 && cart.every((it) => it.checked);
  const checkedItems = cart.filter((it) => it.checked);
  const totalCount = checkedItems.reduce((s, it) => s + it.quantity, 0);
  const totalPrice = checkedItems.reduce((s, it) => s + it.price * it.quantity, 0);

  const toggleAll = () =>
    setCart((prev) => prev.map((it) => ({ ...it, checked: !allChecked })));

  const goCheckout = () => {
    if (checkedItems.length === 0) {
      Taro.showToast({ title: '请选择商品', icon: 'none' });
      return;
    }
    Taro.showToast({ title: `结算 ${totalCount} 件`, icon: 'success' });
  };

  return (
    <View className="cart">
      <ScrollView className="cart__scroll" scrollY>
        {cart.length === 0 ? (
          <View className="cart__empty">
            <View className="cart__empty-icon">
              <Text>🛒</Text>
            </View>
            <Text className="cart__empty-text">购物车空空如也</Text>
          </View>
        ) : (
          <View className="cart__list">
            {cart.map((item) => (
              <View className="cart__item" key={item.productId}>
                <View
                  className={`cart__check${item.checked ? ' is-checked' : ''}`}
                  onClick={() => toggleCheck(item.productId)}
                >
                  {item.checked && <Text className="cart__check-mark">✓</Text>}
                </View>
                <View className="cart__item-image">
                  <Image className="cart__item-img" src={getMockImage(item.imageLabel)} mode="aspectFill" />
                </View>
                <View className="cart__item-body">
                  <Text className="cart__item-name">{item.name}</Text>
                  <Text className="cart__item-spec">{item.spec}</Text>
                  <View className="cart__item-foot">
                    <View className="cart__price-row">
                      <Text className="cart__price-symbol">¥</Text>
                      <Text className="cart__price">
                        {item.price % 1 === 0 ? item.price.toFixed(0) : item.price.toFixed(1)}
                      </Text>
                    </View>
                    <View className="cart__qty">
                      <View
                        className="cart__qty-btn"
                        onClick={() => updateQty(item.productId, -1)}
                      >
                        <Text>−</Text>
                      </View>
                      <Text className="cart__qty-num">{item.quantity}</Text>
                      <View
                        className="cart__qty-btn"
                        onClick={() => updateQty(item.productId, 1)}
                      >
                        <Text>+</Text>
                      </View>
                    </View>
                  </View>
                </View>
                <View
                  className="cart__remove"
                  onClick={() => removeItem(item.productId)}
                >
                  <Text>🗑</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View className="cart__rec-title">
          <View className="cart__rec-line" />
          <Text className="cart__rec-text">为你推荐</Text>
          <View className="cart__rec-line" />
        </View>
        {recommend.map((product, idx) => (
          <ProductCard key={product.id} product={product} index={idx} />
        ))}

        <View className="cart__bottom-spacer" />
      </ScrollView>

      {cart.length > 0 && (
        <View className="cart__settle">
          <View
            className={`cart__check cart__check--all${allChecked ? ' is-checked' : ''}`}
            onClick={toggleAll}
          >
            {allChecked && <Text className="cart__check-mark">✓</Text>}
          </View>
          <Text className="cart__settle-all">全选</Text>
          <View className="cart__settle-spacer" />
          <View className="cart__settle-total">
            <Text className="cart__settle-label">合计</Text>
            <Text className="cart__settle-price">¥{totalPrice.toFixed(2)}</Text>
          </View>
          <Button className="cart__settle-btn" onClick={goCheckout}>
            <Text className="cart__settle-btn-text">结算 ({totalCount})</Text>
          </Button>
        </View>
      )}
    </View>
  );
}
