import Taro from '@tarojs/taro';
import { Button, Image, ScrollView, Text, View } from '@tarojs/components';
import type { ReactNode } from 'react';
import { emitTabSelected, TAB_PATHS } from '@/lib/tabbar';
import { requireLogin } from '@/lib/auth-guard';
import { PICTURE_IMAGES } from '@/lib/picture-assets';

export type CardAction = {
  label: string;
  path: string;
  tone?: 'primary' | 'plain';
};

export function go(path: string) {
  if (TAB_PATHS.includes(path)) {
    emitTabSelected(path);
    void Taro.switchTab({ url: path });
    return;
  }
  void Taro.navigateTo({ url: path });
}

export function goWithLogin(path: string) {
  if (!requireLogin()) return;
  go(path);
}

export function back() {
  const pages = Taro.getCurrentPages();
  if (pages.length > 1) {
    void Taro.navigateBack();
    return;
  }
  void Taro.switchTab({ url: '/pages/index/index' });
}

const mockImageMap: Record<string, string> = {
  草莓: PICTURE_IMAGES.strawberry,
  车厘子: PICTURE_IMAGES.cherries,
  欧包: PICTURE_IMAGES.bread,
  三文鱼: PICTURE_IMAGES.salmon,
  抹茶: PICTURE_IMAGES.matcha,
  苹果: PICTURE_IMAGES.apples,
  生鲜: PICTURE_IMAGES.blueberries,
  食品: PICTURE_IMAGES.bread,
  精选: PICTURE_IMAGES.oliveOil,
  晒单: PICTURE_IMAGES.strawberry,
  凭证: PICTURE_IMAGES.scarf,
  上传图片: PICTURE_IMAGES.scarf,
  服饰: PICTURE_IMAGES.scarf
};

export function getMockImage(label: string): string {
  return mockImageMap[label] || PICTURE_IMAGES.oliveOil;
}

export function MockImage({
  label,
  size = 'medium'
}: {
  label: string;
  size?: 'small' | 'medium' | 'large';
}) {
  return (
    <View className={`mock-image ${size}`}>
      <Image className="mock-img" src={getMockImage(label)} mode="aspectFill" />
      <Text className="mock-image-label">{label}</Text>
    </View>
  );
}

export function MiniAvatar({
  label,
  tone = 'orange',
  src
}: {
  label: string;
  tone?: 'orange' | 'violet' | 'green' | 'blue' | 'pink' | 'amber' | 'slate';
  src?: string;
}) {
  return (
    <View className={`mt-avatar ${tone}`}>
      {src ? (
        <Image className="mt-avatar__img" src={src} mode="aspectFill" />
      ) : (
        <Text>{String(label || '鸣').slice(0, 1)}</Text>
      )}
    </View>
  );
}

export function Badge({
  children,
  tone = 'orange'
}: {
  children: ReactNode;
  tone?: 'orange' | 'green' | 'violet' | 'gray' | 'blue';
}) {
  return <Text className={`mt-badge ${tone}`}>{children}</Text>;
}

export function IconTile({
  icon,
  tone = 'orange'
}: {
  icon: string;
  tone?: 'orange' | 'violet' | 'green' | 'blue' | 'pink' | 'amber' | 'slate';
}) {
  return (
    <View className={`mt-icon-tile ${tone}`}>
      <Text>{icon}</Text>
    </View>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text className="section-label">{children}</Text>;
}

function Header({
  title,
  subtitle,
  backable = false,
  action
}: {
  title: string;
  subtitle?: string;
  backable?: boolean;
  action?: CardAction;
}) {
  return (
    <View className="mini-header">
      <View className="mini-header-main">
        {backable && (
          <Button className="icon-button" onClick={back}>
            ‹
          </Button>
        )}
        <View className="mini-header-copy">
          <Text className="mini-title">{title}</Text>
          {subtitle && <Text className="mini-subtitle">{subtitle}</Text>}
        </View>
        {action && (
          <Button className="mini-header-action" onClick={() => go(action.path)}>
            {action.label}
          </Button>
        )}
      </View>
    </View>
  );
}

export function PageShell({
  title,
  subtitle,
  children,
  backable = false,
  action,
  scrollable = true,
  hideHeader = false
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  backable?: boolean;
  action?: CardAction;
  scrollable?: boolean;
  hideHeader?: boolean;
}) {
  return (
    <View className="mini-page">
      {!hideHeader && <Header title={title} subtitle={subtitle} backable={backable} action={action} />}
      {scrollable ? (
        <ScrollView className="mini-scroll" scrollY>
          <View className="mini-content">{children}</View>
        </ScrollView>
      ) : (
        <View className="mini-content">{children}</View>
      )}
    </View>
  );
}
