import Taro from '@tarojs/taro';

const HOME_REFRESH_KEY = 'mt_home_refresh_at';

export function requestHomeRefresh() {
  Taro.setStorageSync(HOME_REFRESH_KEY, String(Date.now()));
}

export function consumeHomeRefreshRequest() {
  const value = Taro.getStorageSync<string>(HOME_REFRESH_KEY);
  if (!value) return false;
  Taro.removeStorageSync(HOME_REFRESH_KEY);
  return true;
}
