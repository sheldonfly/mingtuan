import { useEffect, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import Taro from '@tarojs/taro';
import { Button, Image, Input, ScrollView, Text, View } from '@tarojs/components';
import { products as mockProducts, type MiniProduct } from '@/lib/mock';
import './index.scss';

const HOT_SEARCHES = ['草莓', '车厘子', '欧包', '抹茶', '三文鱼', '蓝莓', '苹果', '橄榄油'];
const DEFAULT_HISTORY = ['丹东草莓', '手工面包', '抹茶粉', '车厘子'];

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

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<string[]>(DEFAULT_HISTORY);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<MiniProduct[]>([]);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    // try restore history
    try {
      const stored = Taro.getStorageSync('search_history') as string[] | undefined;
      if (Array.isArray(stored) && stored.length > 0) setHistory(stored);
    } catch {}
  }, []);

  const persistHistory = (next: string[]) => {
    setHistory(next);
    try { Taro.setStorageSync('search_history', next); } catch {}
  };

  const doSearch = (text?: string) => {
    const q = (text ?? query).trim();
    if (!q) return;
    setIsSearching(true);
    setHasSearched(true);
    setQuery(q);
    setTimeout(() => {
      const filtered = mockProducts.filter(
        (p) =>
          p.name.includes(q) ||
          p.desc.includes(q) ||
          p.merchant.includes(q) ||
          p.tag.includes(q) ||
          p.imageLabel.includes(q)
      );
      setResults(filtered);
      setIsSearching(false);
      persistHistory([q, ...history.filter((h) => h !== q)].slice(0, 10));
    }, 240);
  };

  const clearHistory = () => persistHistory([]);
  const removeHistoryItem = (item: string) =>
    persistHistory(history.filter((h) => h !== item));

  const recommend = mockProducts.slice(0, 3);

  return (
    <View className="sp-page">
      <View className="sp-header">
        <View className="sp-header__bar">
          <Text className="sp-header__icon">🔍</Text>
          <Input
            className="sp-header__input"
            value={query}
            placeholder="搜索商品、团长"
            placeholderClass="sp-placeholder"
            confirmType="search"
            onInput={(e) => setQuery(e.detail.value)}
            onConfirm={() => doSearch()}
            focus
          />
          {query && (
            <View
              className="sp-header__clear"
              onClick={() => { setQuery(''); setHasSearched(false); setResults([]); }}
            >
              <Text className="sp-header__clear-x">×</Text>
            </View>
          )}
        </View>
        <Button className="sp-header__btn" onClick={() => doSearch()}>搜索</Button>
      </View>

      <ScrollView className="sp-scroll" scrollY enhanced showScrollbar={false}>
        {!hasSearched ? (
          <View className="sp-default">
            {history.length > 0 && (
              <View className="sp-section">
                <View className="sp-section__head">
                  <View className="sp-section__title">
                    <Text className="sp-section__icon">🕐</Text>
                    <Text className="sp-section__text">搜索历史</Text>
                  </View>
                  <View className="sp-section__clear" onClick={clearHistory}>
                    <Text className="sp-section__clear-x">×</Text>
                  </View>
                </View>
                <View className="sp-history">
                  {history.map((item) => (
                    <View key={item} className="sp-chip" onClick={() => doSearch(item)}>
                      <Text className="sp-chip__text">{item}</Text>
                      <Text
                        className="sp-chip__x"
                        onClick={(e) => { e.stopPropagation(); removeHistoryItem(item); }}
                      >×</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View className="sp-section">
              <View className="sp-section__title sp-section__title--standalone">
                <Text className="sp-section__icon sp-section__icon--rose">📈</Text>
                <Text className="sp-section__text">热门搜索</Text>
              </View>
              <View className="sp-hot">
                {HOT_SEARCHES.map((item, idx) => (
                  <View key={item} className="sp-hot__item" onClick={() => doSearch(item)}>
                    <Text className={`sp-hot__rank ${idx < 3 ? 'sp-hot__rank--top' : 'sp-hot__rank--gray'}`}>{idx + 1}</Text>
                    <Text className="sp-hot__text">{item}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="sp-section">
              <Text className="sp-section__text sp-section__text--standalone">猜你喜欢</Text>
              <View className="sp-recommend">
                {recommend.map((p) => (
                  <View
                    key={p.id}
                    className="sp-rec-item"
                    onClick={() => doSearch(p.name.slice(0, 4))}
                  >
                    <View className="sp-rec-item__thumb">
                      <Image className="sp-rec-item__img" src={getProductImage(p)} mode="aspectFill" />
                    </View>
                    <View className="sp-rec-item__info">
                      <Text className="sp-rec-item__name">{p.name}</Text>
                      <Text className="sp-rec-item__merchant">{p.merchant}</Text>
                    </View>
                    <Text className="sp-rec-item__price">¥{p.price}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        ) : (
          <View className="sp-results">
            {isSearching ? (
              <View className="sp-loading">
                <Text className="sp-loading__icon">⌛</Text>
              </View>
            ) : results.length > 0 ? (
              <>
                <Text className="sp-results__count">找到 {results.length} 个结果</Text>
                <View className="sp-results__list">
                  {results.map((p) => (
                    <View key={p.id} className="sp-result-card">
                      <Image className="sp-result-card__img" src={getProductImage(p)} mode="aspectFill" />
                      <View className="sp-result-card__info">
                        <Text className="sp-result-card__name">{p.name}</Text>
                        <Text className="sp-result-card__desc">{p.desc}</Text>
                        <Text className="sp-result-card__merchant">{p.merchant}</Text>
                        <View className="sp-result-card__price-row">
                          <Text className="sp-result-card__price">¥{p.price}</Text>
                          <Text className="sp-result-card__origin">¥{p.originalPrice}</Text>
                          <Text className="sp-result-card__tag">{p.tag}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <View className="sp-empty">
                <View className="sp-empty__icon"><Text>🔍</Text></View>
                <Text className="sp-empty__title">没有找到相关商品</Text>
                <Text className="sp-empty__desc">换个关键词试试吧</Text>
              </View>
            )}
            <View className="sp-results__bottom" />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
