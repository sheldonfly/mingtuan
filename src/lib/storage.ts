import Taro from '@tarojs/taro';
import type { User } from './types';

const TOKEN_KEY = 'mt_auth_token';
const USER_KEY = 'mt_current_user';

export function getToken() {
  return Taro.getStorageSync<string>(TOKEN_KEY) || '';
}

export function setToken(token: string) {
  Taro.setStorageSync(TOKEN_KEY, token);
}

export function clearToken() {
  Taro.removeStorageSync(TOKEN_KEY);
}

export function getCurrentUser() {
  return Taro.getStorageSync<User | null>(USER_KEY) || null;
}

export function setCurrentUser(user: User) {
  Taro.setStorageSync(USER_KEY, user);
}

export function clearCurrentUser() {
  Taro.removeStorageSync(USER_KEY);
}
