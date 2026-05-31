import Taro from '@tarojs/taro';

export const TABBAR_SELECT_EVENT = 'mt:tabbar:selected';

export const TAB_PATHS = [
  '/pages/index/index',
  '/pages/orders/index',
  '/pages/group/index',
  '/pages/messages/index',
  '/pages/profile/index'
];

export function normalizeTabPath(route?: string) {
  return route?.startsWith('/') ? route : `/${route || 'pages/index/index'}`;
}

export function currentTabPath() {
  const pages = Taro.getCurrentPages();
  return normalizeTabPath(pages[pages.length - 1]?.route);
}

export function emitTabSelected(path?: string) {
  Taro.eventCenter.trigger(TABBAR_SELECT_EVENT, normalizeTabPath(path || currentTabPath()));
}
