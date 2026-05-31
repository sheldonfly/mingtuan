import Taro from '@tarojs/taro';

export const PROFILE_WALLET_REFRESH_EVENT = 'profile-wallet-refresh';
const PROFILE_WALLET_REFRESH_FLAG = 'profile_wallet_refresh_required';

export function markProfileWalletRefresh() {
  Taro.setStorageSync(PROFILE_WALLET_REFRESH_FLAG, '1');
  Taro.eventCenter.trigger(PROFILE_WALLET_REFRESH_EVENT);
}

export function consumeProfileWalletRefreshFlag() {
  const shouldRefresh = Taro.getStorageSync(PROFILE_WALLET_REFRESH_FLAG) === '1';
  if (shouldRefresh) Taro.removeStorageSync(PROFILE_WALLET_REFRESH_FLAG);
  return shouldRefresh;
}
