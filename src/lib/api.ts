import Taro from '@tarojs/taro';
import { getToken } from './storage';

export const API_BASE = process.env.TARO_APP_API_BASE || 'http://127.0.0.1:8080';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

type RequestOptions = {
  method?: Method;
  data?: Record<string, unknown> | unknown[];
  auth?: boolean;
  timeout?: number;
};

export async function request<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const shouldAttachAuth = url.startsWith('/api/admin/') || options.auth !== false;
  const res = await Taro.request<T>({
    url: `${API_BASE}${url}`,
    method: options.method || 'GET',
    data: options.data,
    header: {
      'content-type': 'application/json',
      ...(shouldAttachAuth && token ? { 'X-Auth-Token': token } : {})
    },
    timeout: options.timeout || 12000
  });

  if (res.statusCode >= 200 && res.statusCode < 300) {
    return res.data;
  }

  const body = res.data as { message?: string; error?: string } | undefined;
  throw new Error(body?.message || body?.error || `请求失败：${res.statusCode}`);
}

export async function safeRequest<T>(url: string, options: RequestOptions = {}): Promise<T | null> {
  const token = getToken();
  const shouldAttachAuth = url.startsWith('/api/admin/') || options.auth !== false;
  return new Promise((resolve) => {
    Taro.request<T>({
      url: `${API_BASE}${url}`,
      method: options.method || 'GET',
      data: options.data,
      header: {
        'content-type': 'application/json',
        ...(shouldAttachAuth && token ? { 'X-Auth-Token': token } : {})
      },
      timeout: options.timeout || 5000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        resolve(null);
      },
      fail() {
        resolve(null);
      }
    });
  });
}

export function maskPhone(phone?: string) {
  if (!phone || phone.length < 7) return '审核通过后可见';
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}
