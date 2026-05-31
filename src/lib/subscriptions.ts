import Taro from '@tarojs/taro';
import { request } from './api';

const SUBSCRIPTION_KEY = 'mt_subscribed_merchants';

export type SubscribedMerchant = {
  id: string;
  name: string;
  avatar?: string;
};

export function readSubscribedMerchants(): SubscribedMerchant[] {
  const value = Taro.getStorageSync<SubscribedMerchant[]>(SUBSCRIPTION_KEY);
  return Array.isArray(value) ? value.filter((item) => item?.id) : [];
}

export function isMerchantSubscribed(merchantId: string) {
  return readSubscribedMerchants().some((item) => item.id === merchantId);
}

function writeSubscribedMerchants(list: SubscribedMerchant[]) {
  Taro.setStorageSync(SUBSCRIPTION_KEY, list);
}

export async function toggleMerchantSubscription(
  merchant: SubscribedMerchant,
  userId = 'u1'
) {
  const list = readSubscribedMerchants();
  const existed = list.some((item) => item.id === merchant.id);
  const nextSubscribed = !existed;

  if (nextSubscribed) {
    writeSubscribedMerchants([
      { id: merchant.id, name: merchant.name, avatar: merchant.avatar || '' },
      ...list.filter((item) => item.id !== merchant.id)
    ]);
    request('/api/subscriptions', {
      method: 'POST',
      auth: false,
      data: {
        merchantId: merchant.id,
        merchantName: merchant.name,
        merchantAvatar: merchant.avatar || '',
        userId
      }
    }).catch(() => {});
  } else {
    writeSubscribedMerchants(list.filter((item) => item.id !== merchant.id));
    request('/api/subscriptions/unsubscribe', {
      method: 'POST',
      auth: false,
      data: {
        merchantId: merchant.id,
        userId
      }
    }).catch(() => {});
  }

  return nextSubscribed;
}
