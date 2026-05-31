import Taro from '@tarojs/taro';

let hideTimer: ReturnType<typeof setTimeout> | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
let visibleSince = 0;

function clearTimers() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
}

export function showPageLoading(title = '加载中') {
  clearTimers();
  visibleSince = Date.now();
  Taro.showLoading({ title, mask: true });
  fallbackTimer = setTimeout(() => {
    hidePageLoading();
  }, 1800);
}

export function hidePageLoading(minDuration = 260) {
  const elapsed = Date.now() - visibleSince;
  const delay = Math.max(0, minDuration - elapsed);
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    clearTimers();
    Taro.hideLoading();
  }, delay);
}
