import Taro from '@tarojs/taro';
import { getCurrentUser, getToken } from './storage';

let loginPrompting = false;

export function isLoggedIn() {
  const user = getCurrentUser();
  return Boolean(user?.id && getToken());
}

export function requireLogin(content = '请先登录后再使用该功能') {
  if (isLoggedIn()) return true;
  if (loginPrompting) return false;
  loginPrompting = true;
  Taro.showModal({
    title: '请先登录',
    content,
    showCancel: false,
    confirmText: '去登录',
    success: () => {
      void Taro.navigateTo({ url: '/pages/login/index' });
    },
    complete: () => {
      loginPrompting = false;
    }
  });
  return false;
}

