import { useMemo, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

interface ReviewItem {
  id: string;
  productName: string;
  productImage: string;
  merchantName: string;
  rating: number;
  content: string;
  images: string[];
  createdAt: string;
  replyCount: number;
  likes: number;
}

const MOCK_REVIEWS: ReviewItem[] = [
  {
    id: 'r1',
    productName: '丹东99草莓 1盒装 约300g',
    productImage: PICTURE_IMAGES.strawberry,
    merchantName: '阳光果园·精选直达',
    rating: 5,
    content:
      '草莓非常新鲜，个头也很大，甜度很高，包装也很用心，冷链运输收到的时候还是冰冰凉凉的。下次还会回购！强烈推荐给大家~',
    images: [PICTURE_IMAGES.strawberry, PICTURE_IMAGES.blueberries],
    createdAt: '2025-01-15',
    replyCount: 2,
    likes: 12
  },
  {
    id: 'r2',
    productName: '手工欧包 全麦酸种面包',
    productImage: PICTURE_IMAGES.bread,
    merchantName: '妈妈的味道·手工烘焙',
    rating: 5,
    content: '面包口感非常好，外脆内软，麦香浓郁。全麦的感觉很健康，已经第三次回购了，全家人都很喜欢。',
    images: [PICTURE_IMAGES.bread],
    createdAt: '2025-01-14',
    replyCount: 1,
    likes: 8
  },
  {
    id: 'r3',
    productName: '新疆阿克苏冰糖心苹果 5斤装',
    productImage: PICTURE_IMAGES.apples,
    merchantName: '优选生鲜配送站',
    rating: 4,
    content: '苹果很甜，冰糖心确实有，但有几个有磕碰。总体还算满意。',
    images: [],
    createdAt: '2025-01-12',
    replyCount: 0,
    likes: 3
  },
  {
    id: 'r4',
    productName: '挪威三文鱼新鲜整条 约1.2kg',
    productImage: PICTURE_IMAGES.salmon,
    merchantName: '海鲜码头·产地直供',
    rating: 3,
    content: '鱼整体不错，但收到的时候冰袋已经化了，温度偏高。建议加强冷链措施。',
    images: [PICTURE_IMAGES.salmon],
    createdAt: '2025-01-10',
    replyCount: 3,
    likes: 5
  }
];

const TABS: Array<'全部' | '有图' | '待评价'> = ['全部', '有图', '待评价'];

export default function MyReviewsPage() {
  const [tab, setTab] = useState<'全部' | '有图' | '待评价'>('全部');
  const [reviews, setReviews] = useState(MOCK_REVIEWS);

  const filtered = useMemo(() => {
    if (tab === '全部') return reviews;
    if (tab === '有图') return reviews.filter(r => r.images.length > 0);
    return [];
  }, [tab, reviews]);

  const counts = useMemo(
    () => ({
      全部: reviews.length,
      有图: reviews.filter(r => r.images.length > 0).length,
      待评价: 2
    }),
    [reviews]
  );

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  const goWrite = () => {
    Taro.navigateTo({ url: '/pages/review-write/index' });
  };

  const removeReview = (id: string) => {
    Taro.showModal({
      title: '提示',
      content: '确定删除这条评价？',
      confirmColor: '#f43f5e',
      success: res => {
        if (res.confirm) {
          setReviews(prev => prev.filter(r => r.id !== id));
        }
      }
    });
  };

  return (
    <View className='mr-page'>
      <View className='mr-header'>
        <View className='mr-header__bar'>
          <Text className='mr-header__action' onClick={goWrite}>
            写评价
          </Text>
        </View>

        <View className='mr-tabs'>
          {TABS.map(t => {
            const active = tab === t;
            return (
              <View
                key={t}
                className={`mr-tab ${active ? 'mr-tab--active' : ''}`}
                onClick={() => setTab(t)}
              >
                <Text className='mr-tab__label'>
                  {t}
                  <Text className='mr-tab__count'> ({counts[t]})</Text>
                </Text>
                {active && <View className='mr-tab__indicator' />}
              </View>
            );
          })}
        </View>
      </View>

      <ScrollView scrollY className='mr-scroll'>
        <View className='mr-list'>
          {filtered.map(review => (
            <View key={review.id} className='mr-card'>
              <View className='mr-card__top'>
                <View className='mr-card__thumb'>
                  <Image
                    src={review.productImage}
                    mode='aspectFill'
                    className='mr-card__img'
                  />
                </View>
                <View className='mr-card__head-main'>
                  <Text className='mr-card__name'>{review.productName}</Text>
                  <Text className='mr-card__merchant'>{review.merchantName}</Text>
                </View>
                <Text className='mr-card__time'>{review.createdAt}</Text>
              </View>

              <View className='mr-card__stars'>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Text
                    key={i}
                    className={`mr-card__star ${i < review.rating ? 'mr-card__star--on' : ''}`}
                  >
                    ★
                  </Text>
                ))}
              </View>

              <Text className='mr-card__content'>{review.content}</Text>

              {review.images.length > 0 && (
                <View className='mr-card__imgs'>
                  {review.images.map((img, i) => (
                    <View key={`m-img-${i}`} className='mr-card__img-wrap'>
                      <Image src={img} mode='aspectFill' className='mr-card__img-thumb' />
                    </View>
                  ))}
                </View>
              )}

              <View className='mr-card__bottom'>
                <View className='mr-card__stats'>
                  <View className='mr-card__stat'>
                    <Text className='mr-card__stat-icon'>💬</Text>
                    <Text>{review.replyCount} 回复</Text>
                  </View>
                  <Text className='mr-card__stat-likes'>{review.likes} 赞</Text>
                </View>
                <View className='mr-card__delete' onClick={() => removeReview(review.id)}>
                  <Text className='mr-card__delete-icon'>🗑</Text>
                  <Text>删除</Text>
                </View>
              </View>
            </View>
          ))}

          {filtered.length === 0 && (
            <View className='mr-empty'>
              <View className='mr-empty__icon'>★</View>
              <Text className='mr-empty__text'>
                {tab === '待评价' ? '暂无待评价订单' : '暂无评价'}
              </Text>
            </View>
          )}

          <View className='mr-bottom-spacer' />
        </View>
      </ScrollView>
    </View>
  );
}
