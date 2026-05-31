import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

interface Address {
  id: string;
  name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  detail: string;
  isDefault?: boolean;
  is_default?: boolean;
}

interface GroupBuyDetail {
  id?: string;
  productId?: string;
  productName?: string;
  productImages?: string[] | string;
  productPrice?: number | string;
  groupPrice?: number | string;
  productOriginalPrice?: number | string;
  merchantId?: string;
  merchantName?: string;
  merchantAvatar?: string;
  leaderName?: string;
  leaderAvatar?: string;
  status?: string;
  buyType?: string;
  salesMode?: string;
  presaleShipDate?: string;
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

function priceText(value: number) {
  return value % 1 === 0 ? value.toFixed(0) : value.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
}

function fullAddress(address: Address) {
  return `${address.province || ''}${address.city || ''}${address.district || ''}${address.detail || ''}`;
}

function normalizeAddress(address: Address): Address {
  return {
    ...address,
    isDefault: Boolean(address.isDefault ?? address.is_default)
  };
}

export default function GroupCheckoutPage() {
  const router = useRouter();
  const groupBuyId = String(router.params.id || '');
  const user = getCurrentUser();
  const [groupBuy, setGroupBuy] = useState<GroupBuyDetail | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [remark, setRemark] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const selectedAddress = useMemo(
    () => addresses.find((item) => item.id === selectedAddressId) || addresses[0],
    [addresses, selectedAddressId]
  );

  const productImages = parseStringList(groupBuy?.productImages).map(resolveImage).filter(Boolean);
  const productImage = productImages[0] || '';
  const productName = String(groupBuy?.productName || '团购商品');
  const merchantName = String(groupBuy?.merchantName || groupBuy?.leaderName || '团长');
  const merchantAvatar = resolveImage(String(groupBuy?.merchantAvatar || groupBuy?.leaderAvatar || ''));
  const unitPrice = Number(groupBuy?.groupPrice || groupBuy?.productPrice || 0);
  const originalPrice = Number(groupBuy?.productOriginalPrice || unitPrice || 0);
  const subtotal = unitPrice * quantity;
  const freight = subtotal >= 49 ? 0 : 8;
  const discount = Math.max(0, originalPrice * quantity - subtotal);
  const payAmount = subtotal + freight;
  const buyType = groupBuy?.buyType || groupBuy?.salesMode || 'group_buy';

  const loadData = useCallback(async () => {
    if (!groupBuyId) return;
    if (!user?.id) {
      Taro.showModal({
        title: '请先登录',
        content: '登录后才能跟团购买',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) Taro.navigateTo({ url: '/pages/login/index' });
        }
      });
      return;
    }
    setLoading(true);
    try {
      const [gbRes, addrRes] = await Promise.all([
        request<{ success?: boolean; data?: GroupBuyDetail }>(`/api/group-buys/${encodeURIComponent(groupBuyId)}`, { auth: false }),
        request<Address[]>(`/api/addresses?userId=${encodeURIComponent(user.id)}`, { auth: false })
      ]);
      const nextGroupBuy = gbRes?.data || (gbRes as unknown as GroupBuyDetail);
      const nextAddresses = (addrRes || []).map(normalizeAddress);
      setGroupBuy(nextGroupBuy);
      setAddresses(nextAddresses);
      setSelectedAddressId((current) => {
        if (current && nextAddresses.some((item) => item.id === current)) return current;
        return nextAddresses.find((item) => item.isDefault)?.id || nextAddresses[0]?.id || '';
      });
    } catch {
      Taro.showToast({ title: '结算信息加载失败', icon: 'none' });
    } finally {
      setLoading(false);
    }
  }, [groupBuyId, user?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useDidShow(() => {
    void loadData();
  });

  const changeQuantity = (delta: number) => {
    setQuantity((value) => Math.max(1, Math.min(99, value + delta)));
  };

  const chooseAddress = () => {
    if (addresses.length === 0) {
      Taro.navigateTo({ url: '/pages/address-edit/index' });
      return;
    }
    Taro.showActionSheet({
      itemList: [...addresses.map((item) => `${item.name} ${item.phone} ${fullAddress(item)}`), '新增收货地址'],
      success: (res) => {
        if (res.tapIndex === addresses.length) {
          Taro.navigateTo({ url: '/pages/address-edit/index' });
          return;
        }
        const picked = addresses[res.tapIndex];
        if (picked) setSelectedAddressId(picked.id);
      }
    }).catch(() => {});
  };

  const submitOrder = async () => {
    if (submitting) return;
    if (!user?.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!selectedAddress) {
      Taro.showToast({ title: '请先添加收货地址', icon: 'none' });
      return;
    }
    if (!groupBuyId || !groupBuy) {
      Taro.showToast({ title: '团购信息不存在', icon: 'none' });
      return;
    }
    if (groupBuy.status && !['in_progress', 'active'].includes(String(groupBuy.status))) {
      Taro.showToast({ title: '当前团购已结束', icon: 'none' });
      return;
    }

    setSubmitting(true);
    try {
      const snapshot = `${selectedAddress.name} ${selectedAddress.phone} ${fullAddress(selectedAddress)}`;
      const orderRes = await request<{ success?: boolean; order?: { id?: string }; message?: string }>('/api/orders', {
        method: 'POST',
        data: {
          userId: user.id,
          merchantId: groupBuy.merchantId || '',
          merchantName,
          merchantAvatar,
          productId: groupBuy.productId || '',
          productName,
          productImage,
          productPrice: unitPrice,
          quantity,
          totalAmount: payAmount,
          spec: '默认规格',
          groupBuyId,
          remark,
          addressId: selectedAddress.id,
          addressSnapshot: snapshot
        }
      });
      if (orderRes?.success === false) throw new Error(orderRes.message || '提交失败');
      const orderId = orderRes?.order?.id || '';
      if (!orderId) throw new Error('订单创建失败');
      const payRes = await request<{ success?: boolean; message?: string }>(
        `/api/orders/${encodeURIComponent(orderId)}/pay`,
        {
          method: 'POST',
          data: { payMethod: 'wallet' }
        }
      );
      if (payRes?.success === false) throw new Error(payRes.message || '支付失败');
      Taro.showToast({ title: buyType === 'presale' ? '预订成功' : '支付成功', icon: 'success' });
      setTimeout(() => {
        Taro.switchTab({ url: '/pages/orders/index' }).catch(() => {});
      }, 600);
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '提交失败', icon: 'none' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className='gc-page'>
      <ScrollView className='gc-scroll' scrollY>
        {loading ? (
          <View className='gc-loading'>
            <Text>加载中...</Text>
          </View>
        ) : (
          <View className='gc-content'>
            <View className='gc-address' onClick={chooseAddress}>
              {selectedAddress ? (
                <>
                  <View className='gc-address__pin'>
                    <Text>收</Text>
                  </View>
                  <View className='gc-address__body'>
                    <View className='gc-address__top'>
                      <Text className='gc-address__name'>{selectedAddress.name}</Text>
                      <Text className='gc-address__phone'>{selectedAddress.phone}</Text>
                      {selectedAddress.isDefault && <Text className='gc-address__tag'>默认</Text>}
                    </View>
                    <Text className='gc-address__detail'>{fullAddress(selectedAddress)}</Text>
                  </View>
                  <Text className='gc-address__arrow'>›</Text>
                </>
              ) : (
                <>
                  <View className='gc-address__pin gc-address__pin--empty'>
                    <Text>+</Text>
                  </View>
                  <View className='gc-address__body'>
                    <Text className='gc-address__empty-title'>添加收货地址</Text>
                    <Text className='gc-address__detail'>用于商品配送和订单确认</Text>
                  </View>
                  <Text className='gc-address__arrow'>›</Text>
                </>
              )}
            </View>

            <View className='gc-card'>
              <View className='gc-merchant'>
                {merchantAvatar ? (
                  <Image className='gc-merchant__avatar' src={merchantAvatar} mode='aspectFill' />
                ) : (
                  <View className='gc-merchant__avatar gc-merchant__avatar--fallback'>
                    <Text>{merchantName.slice(0, 1)}</Text>
                  </View>
                )}
                <Text className='gc-merchant__name'>{merchantName}</Text>
                <Text className='gc-merchant__badge'>{buyType === 'presale' ? '预售团' : '正在拼团'}</Text>
              </View>

              <View className='gc-product'>
                <View className='gc-product__image-wrap'>
                  {productImage ? (
                    <Image className='gc-product__image' src={productImage} mode='aspectFill' />
                  ) : (
                    <View className='gc-product__image gc-product__image--empty'>
                      <Text>图</Text>
                    </View>
                  )}
                </View>
                <View className='gc-product__body'>
                  <Text className='gc-product__name'>{productName}</Text>
                  <Text className='gc-product__spec'>默认规格 · 拼团价</Text>
                  <View className='gc-product__bottom'>
                    <View className='gc-price'>
                      <Text className='gc-price__symbol'>¥</Text>
                      <Text className='gc-price__num'>{priceText(unitPrice)}</Text>
                      {originalPrice > unitPrice && <Text className='gc-price__origin'>¥{priceText(originalPrice)}</Text>}
                    </View>
                    <View className='gc-qty'>
                      <View className='gc-qty__btn' onClick={() => changeQuantity(-1)}>
                        <Text>-</Text>
                      </View>
                      <Text className='gc-qty__num'>{quantity}</Text>
                      <View className='gc-qty__btn' onClick={() => changeQuantity(1)}>
                        <Text>+</Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            <View className='gc-card'>
              <View className='gc-row'>
                <Text className='gc-row__label'>配送方式</Text>
                <Text className='gc-row__value'>快递配送</Text>
              </View>
              <View className='gc-row'>
                <Text className='gc-row__label'>运费</Text>
                <Text className='gc-row__value'>{freight === 0 ? '免运费' : `¥${priceText(freight)}`}</Text>
              </View>
              {buyType === 'presale' && groupBuy?.presaleShipDate && (
                <View className='gc-row'>
                  <Text className='gc-row__label'>预计发货</Text>
                  <Text className='gc-row__value'>{groupBuy.presaleShipDate}</Text>
                </View>
              )}
              <View className='gc-remark'>
                <Text className='gc-row__label'>订单备注</Text>
                <Input
                  className='gc-remark__input'
                  placeholder='选填，建议和团长协商一致'
                  value={remark}
                  maxlength={80}
                  onInput={(event) => setRemark(event.detail.value)}
                />
              </View>
            </View>

            <View className='gc-card'>
              <View className='gc-row'>
                <Text className='gc-row__label'>商品金额</Text>
                <Text className='gc-row__value'>¥{priceText(subtotal)}</Text>
              </View>
              <View className='gc-row'>
                <Text className='gc-row__label'>团购优惠</Text>
                <Text className='gc-row__value gc-row__value--red'>-¥{priceText(discount)}</Text>
              </View>
              <View className='gc-row'>
                <Text className='gc-row__label'>配送费</Text>
                <Text className='gc-row__value'>¥{priceText(freight)}</Text>
              </View>
              <View className='gc-total-row'>
                <Text className='gc-total-row__label'>实付款</Text>
                <Text className='gc-total-row__price'>¥{priceText(payAmount)}</Text>
              </View>
            </View>

            <View className='gc-tip'>
              <Text>确认支付后生成订单，支付成功后会同步展示在拼团详情中。</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View className='gc-bottom'>
        <View className='gc-bottom__total'>
          <Text className='gc-bottom__label'>合计</Text>
          <Text className='gc-bottom__price'>¥{priceText(payAmount)}</Text>
        </View>
        <View className={`gc-bottom__btn${submitting ? ' gc-bottom__btn--disabled' : ''}`} onClick={submitOrder}>
          <Text>{submitting ? '支付中...' : '立即支付'}</Text>
        </View>
      </View>
    </View>
  );
}
