import { useEffect, useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

interface MiniReview {
  id: string;
  userName: string;
  userColor: string;
  reviewTime: string;
  purchasedImage: string;
  purchasedProduct: string;
  rating: number;
  reviewText: string;
  reviewImages: string[];
}

const MOCK_PRODUCT = {
  name: '丹东99红颜草莓 礼盒装 2斤精选',
  image: PICTURE_IMAGES.strawberry,
  price: 49.9,
  originalPrice: 88,
  createdAt: '2025-01-02',
  viewerCount: 8642,
  followerCount: 1268,
  merchant: {
    name: '鲜果时光严选',
    avatar: ''
  }
};

const USER_COLORS = ['#a78bfa', '#f472b6', '#fb923c', '#34d399', '#60a5fa', '#facc15', '#fb7185'];

const MOCK_REVIEWS: MiniReview[] = [
  {
    id: 'r1',
    userName: '小李子',
    userColor: USER_COLORS[0],
    reviewTime: '2025-01-08',
    purchasedImage: PICTURE_IMAGES.strawberry,
    purchasedProduct: '丹东99红颜草莓 2斤',
    rating: 5,
    reviewText:
      '草莓个头特别大，颜色鲜红，咬开汁水超多，甜度刚刚好，全家人都爱吃。包装很认真，每颗都用泡沫保护，到货完好无损。',
    reviewImages: [PICTURE_IMAGES.strawberry, PICTURE_IMAGES.cherries]
  },
  {
    id: 'r2',
    userName: 'Anna',
    userColor: USER_COLORS[1],
    reviewTime: '2025-01-07',
    purchasedImage: PICTURE_IMAGES.apples,
    purchasedProduct: '阿克苏冰糖心苹果 5斤',
    rating: 5,
    reviewText: '已经回购第三次了，每次都很新鲜，孩子放学回家就吃一颗，比超市买的还划算。',
    reviewImages: [PICTURE_IMAGES.apples]
  },
  {
    id: 'r3',
    userName: '老王',
    userColor: USER_COLORS[2],
    reviewTime: '2025-01-06',
    purchasedImage: PICTURE_IMAGES.blueberries,
    purchasedProduct: '云南高原蓝莓 6盒装',
    rating: 4,
    reviewText: '蓝莓粒粒饱满，酸甜适中。下次希望盒子能够再多塞紧实一些，到货时有少量挤压。',
    reviewImages: []
  },
  {
    id: 'r4',
    userName: 'mango',
    userColor: USER_COLORS[3],
    reviewTime: '2025-01-05',
    purchasedImage: PICTURE_IMAGES.salmon,
    purchasedProduct: '挪威三文鱼 1.2kg',
    rating: 5,
    reviewText: '冰鲜送达，鱼肉颜色非常漂亮。和朋友拼团很划算，下次还会一起买。',
    reviewImages: [PICTURE_IMAGES.salmon, PICTURE_IMAGES.strawberry]
  }
];

function fmtPrice(n: number) {
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(1);
}

function formatNumber(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export default function ReviewListPage() {
  const [reviews, setReviews] = useState<MiniReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setReviews(MOCK_REVIEWS);
      setLoading(false);
    }, 200);
    return () => clearTimeout(t);
  }, []);

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/index/index' }));
  };

  return (
    <View className='rl-page'>

      <ScrollView scrollY className='rl-scroll'>
        <View className='rl-body'>
          {/* 商家+商品概览 */}
          <View className='rl-summary'>
            <View className='rl-merchant'>
              <View className='rl-merchant__avatar'>
                <Text>{MOCK_PRODUCT.merchant.name.slice(0, 1)}</Text>
              </View>
              <View className='rl-merchant__main'>
                <Text className='rl-merchant__name'>{MOCK_PRODUCT.merchant.name}</Text>
                <View className='rl-merchant__meta'>
                  <Text className='rl-merchant__time'>上架 {MOCK_PRODUCT.createdAt}</Text>
                  <View className='rl-merchant__stat'>
                    <Text className='rl-merchant__icon'>👁</Text>
                    <Text>{MOCK_PRODUCT.viewerCount}</Text>
                  </View>
                  <View className='rl-merchant__stat'>
                    <Text className='rl-merchant__icon'>👥</Text>
                    <Text>{formatNumber(MOCK_PRODUCT.followerCount)}人跟团</Text>
                  </View>
                </View>
              </View>
            </View>

            <View className='rl-divider' />

            <View className='rl-product'>
              <View className='rl-product__thumb'>
                <Image src={MOCK_PRODUCT.image} mode='aspectFill' className='rl-product__img' />
              </View>
              <View className='rl-product__main'>
                <Text className='rl-product__name'>{MOCK_PRODUCT.name}</Text>
                <View className='rl-product__price-row'>
                  <Text className='rl-product__symbol'>¥</Text>
                  <Text className='rl-product__price'>{fmtPrice(MOCK_PRODUCT.price)}</Text>
                  <Text className='rl-product__origin'>¥{fmtPrice(MOCK_PRODUCT.originalPrice)}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* 评价列表 */}
          <View className='rl-list'>
            <View className='rl-list__head'>
              <Text className='rl-list__title'>团员晒单</Text>
              <View className='rl-list__count'>
                <Text>{reviews.length}人</Text>
              </View>
            </View>

            {loading ? (
              <View className='rl-list__skeleton'>
                {[1, 2, 3].map(i => (
                  <View key={i} className='rl-list__skel-item' />
                ))}
              </View>
            ) : (
              <View className='rl-list__body'>
                {reviews.map((review, i) => (
                  <View key={review.id}>
                    <View className='rl-review'>
                      <View
                        className='rl-review__avatar'
                        style={{ backgroundColor: review.userColor }}
                      >
                        <Text>{review.userName.slice(0, 1)}</Text>
                      </View>
                      <View className='rl-review__main'>
                        <View className='rl-review__head'>
                          <Text className='rl-review__name'>{review.userName}</Text>
                          <Text className='rl-review__time'>{review.reviewTime}</Text>
                        </View>

                        <View className='rl-review__purchased'>
                          <View className='rl-review__purchased-thumb'>
                            <Image
                              src={review.purchasedImage}
                              mode='aspectFill'
                              className='rl-review__purchased-img'
                            />
                          </View>
                          <Text className='rl-review__purchased-name'>{review.purchasedProduct}</Text>
                        </View>

                        <View className='rl-review__stars'>
                          {Array.from({ length: 5 }).map((_, si) => (
                            <Text
                              key={si}
                              className={`rl-review__star ${si < review.rating ? 'rl-review__star--on' : ''}`}
                            >
                              ★
                            </Text>
                          ))}
                        </View>

                        <Text className='rl-review__text'>{review.reviewText}</Text>

                        {review.reviewImages.length > 0 && (
                          <View className='rl-review__imgs'>
                            {review.reviewImages.map((img, ii) => (
                              <View key={ii} className='rl-review__img-wrap'>
                                <Image src={img} mode='aspectFill' className='rl-review__img' />
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    </View>
                    {i < reviews.length - 1 && <View className='rl-review__sep' />}
                  </View>
                ))}
              </View>
            )}
          </View>

          <View className='rl-bottom-spacer' />
        </View>
      </ScrollView>
    </View>
  );
}
