import { useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import Taro from '@tarojs/taro';
import { Button, Image, ScrollView, Text, View } from '@tarojs/components';
import { products as mockProducts, type MiniProduct } from '@/lib/mock';
import './index.scss';

interface CategoryGroup {
  name: string;
  icon: string;
  subcategories: string[];
}

const CATEGORY_GROUPS: CategoryGroup[] = [
  { name: '生鲜水果', icon: '🍓', subcategories: ['草莓', '车厘子', '蓝莓', '苹果', '橙子', '葡萄', '芒果', '西瓜', '香蕉', '猕猴桃'] },
  { name: '海鲜水产', icon: '🐟', subcategories: ['三文鱼', '大虾', '螃蟹', '生蚝', '带鱼', '鲈鱼', '鲍鱼', '扇贝', '龙虾', '海参'] },
  { name: '烘焙面点', icon: '🍞', subcategories: ['面包', '蛋糕', '饼干', '吐司', '馒头', '饺子', '月饼', '粽子'] },
  { name: '进口食品', icon: '🌍', subcategories: ['抹茶', '橄榄油', '巧克力', '咖啡', '蜂蜜', '坚果', '红酒', '奶酪'] },
  { name: '服饰百货', icon: '🧣', subcategories: ['围巾', '帽子', '手套', '袜子', '毛巾', '收纳', '清洁', '纸品'] },
  { name: '乳品饮料', icon: '🥛', subcategories: ['牛奶', '酸奶', '果汁', '茶饮', '咖啡', '气泡水', '植物奶', '豆浆'] },
  { name: '粮油调味', icon: '🫗', subcategories: ['大米', '面粉', '食用油', '酱油', '醋', '食盐', '白糖', '香料'] },
  { name: '滋补养生', icon: '🧴', subcategories: ['蜂蜜', '枸杞', '红枣', '燕窝', '花胶', '人参', '冬虫夏草', '阿胶'] }
];

const GROUP_CATEGORY_MAP: Record<number, string[]> = {
  0: ['生鲜'], 1: ['生鲜'], 2: ['食品'], 3: ['食品'],
  4: ['服饰', '百货'], 5: ['食品'], 6: ['食品'], 7: ['食品']
};

const IMAGE_MAP: Record<string, string> = {
  '草莓': PICTURE_IMAGES.strawberry,
  '蓝莓': PICTURE_IMAGES.blueberries,
  '欧包': PICTURE_IMAGES.scarf,
  '苹果': PICTURE_IMAGES.strawberry,
  '车厘子': PICTURE_IMAGES.blueberries,
  '三文鱼': PICTURE_IMAGES.scarf,
  '抹茶': PICTURE_IMAGES.scarf
};

function getProductImage(p: MiniProduct) {
  return IMAGE_MAP[p.imageLabel] || PICTURE_IMAGES.strawberry;
}

export default function CategoryPage() {
  const [selectedGroup, setSelectedGroup] = useState(0);
  const tags = GROUP_CATEGORY_MAP[selectedGroup] ?? [];
  const hotProducts = tags.length > 0 ? mockProducts.filter((p) => tags.includes(p.category)).slice(0, 4) : [];
  const group = CATEGORY_GROUPS[selectedGroup];

  return (
    <View className="cat-page">
      <View className="cat-header">
        <View className="cat-header__bar" onClick={() => Taro.navigateTo({ url: '/pages/search/index' })}>
          <Text className="cat-header__icon">🔍</Text>
          <Text className="cat-header__placeholder">搜索分类</Text>
        </View>
      </View>

      <View className="cat-body">
        <ScrollView className="cat-side" scrollY enhanced showScrollbar={false}>
          {CATEGORY_GROUPS.map((g, i) => (
            <View
              key={g.name}
              className={`cat-side__item ${selectedGroup === i ? 'cat-side__item--active' : ''}`}
              onClick={() => setSelectedGroup(i)}
            >
              {selectedGroup === i && <View className="cat-side__indicator" />}
              <Text className="cat-side__text">{g.name}</Text>
            </View>
          ))}
        </ScrollView>

        <ScrollView className="cat-main" scrollY enhanced showScrollbar={false}>
          <View className="cat-banner">
            <Text className="cat-banner__icon">{group.icon}</Text>
            <Text className="cat-banner__name">{group.name}</Text>
          </View>

          <View className="cat-section">
            <Text className="cat-section__title">全部分类</Text>
            <View className="cat-grid">
              {group.subcategories.map((sub) => (
                <View
                  key={sub}
                  className="cat-grid__item"
                  onClick={() => Taro.navigateTo({ url: `/pages/search/index?keyword=${encodeURIComponent(sub)}` })}
                >
                  <Text className="cat-grid__icon">{group.icon}</Text>
                  <Text className="cat-grid__text">{sub}</Text>
                </View>
              ))}
            </View>
          </View>

          {hotProducts.length > 0 && (
            <View className="cat-section">
              <Text className="cat-section__title">热门商品</Text>
              <View className="cat-list">
                {hotProducts.map((p) => (
                  <View key={p.id} className="cat-list__item">
                    <View className="cat-list__thumb">
                      <Image className="cat-list__img" src={getProductImage(p)} mode="aspectFill" />
                    </View>
                    <View className="cat-list__info">
                      <Text className="cat-list__name">{p.name}</Text>
                      <View className="cat-list__price-row">
                        <Text className="cat-list__price">¥{p.price}</Text>
                        <Text className="cat-list__origin">¥{p.originalPrice}</Text>
                      </View>
                      <Text className="cat-list__sold">{p.tag}</Text>
                    </View>
                    <Text className="cat-list__chevron">›</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          <View className="cat-bottom" />
        </ScrollView>
      </View>
    </View>
  );
}
