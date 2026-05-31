import { useCallback, useEffect, useState } from 'react';
import Taro, { useDidShow } from '@tarojs/taro';
import { Image, Text, View } from '@tarojs/components';
import { requireLogin } from '@/lib/auth-guard';
import { hidePageLoading, showPageLoading } from '@/lib/page-loading';
import { currentTabPath, emitTabSelected, normalizeTabPath, TABBAR_SELECT_EVENT } from '@/lib/tabbar';
import './index.scss';

const tabs = [
  { pagePath: '/pages/index/index', text: '首页', icon: '/assets/tabbar/home.png', activeIcon: '/assets/tabbar/home-active.png' },
  { pagePath: '/pages/orders/index', text: '订单', icon: '/assets/tabbar/orders.png', activeIcon: '/assets/tabbar/orders-active.png' },
  { pagePath: '/pages/group/index', text: '一键开团', icon: '/assets/tabbar/group.png', activeIcon: '/assets/tabbar/group-active.png', center: true },
  { pagePath: '/pages/messages/index', text: '消息', icon: '/assets/tabbar/messages.png', activeIcon: '/assets/tabbar/messages-active.png', dot: true },
  { pagePath: '/pages/profile/index', text: '我的', icon: '/assets/tabbar/profile.png', activeIcon: '/assets/tabbar/profile-active.png' }
];

const protectedTabs = new Set(['/pages/orders/index', '/pages/group/index', '/pages/messages/index']);

export default function CustomTabBar() {
  const [selected, setSelected] = useState(() => normalizeTabPath(currentTabPath()));

  const syncSelected = useCallback((path?: string) => {
    const next = normalizeTabPath(path || currentTabPath());
    setSelected((prev) => (prev === next ? prev : next));
  }, []);

  useEffect(() => {
    Taro.eventCenter.on(TABBAR_SELECT_EVENT, syncSelected);
    syncSelected();
    return () => {
      Taro.eventCenter.off(TABBAR_SELECT_EVENT, syncSelected);
    };
  }, []);

  useDidShow(() => {
    syncSelected();
    hidePageLoading();
  });

  function switchTo(pagePath: string) {
    if (protectedTabs.has(pagePath) && !requireLogin()) return;
    if (selected === pagePath) return;
    showPageLoading('刷新中');
    setSelected((prev) => (prev === pagePath ? prev : pagePath));
    emitTabSelected(pagePath);
    void Taro.switchTab({
      url: pagePath,
      fail: () => hidePageLoading(0),
      complete: () => {
        setTimeout(() => hidePageLoading(), 500);
      }
    });
  }

  return (
    <View className="mt-tabbar">
      {tabs.map((tab) => {
        const active = selected === tab.pagePath;
        return (
          <View key={tab.pagePath} className={`mt-tabbar-item ${tab.center ? 'center' : ''} ${active ? 'active' : ''}`} onClick={() => switchTo(tab.pagePath)}>
            <View className={tab.center ? 'mt-tabbar-center-icon' : 'mt-tabbar-icon-wrap'}>
              {tab.center ? (
                <Text className="mt-tabbar-plus">+</Text>
              ) : (
                <>
                  <Image className={`mt-tabbar-icon ${active ? '' : 'is-visible'}`} src={tab.icon} mode="aspectFit" />
                  <Image className={`mt-tabbar-icon mt-tabbar-icon--active ${active ? 'is-visible' : ''}`} src={tab.activeIcon} mode="aspectFit" />
                </>
              )}
              {tab.dot && <View className="mt-tabbar-dot" />}
            </View>
            <Text className="mt-tabbar-text">{tab.text}</Text>
          </View>
        );
      })}
    </View>
  );
}
