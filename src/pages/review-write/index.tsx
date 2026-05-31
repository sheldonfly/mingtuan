import { useEffect, useState } from 'react';
import { Button, Image, ScrollView, Switch, Text, Textarea, View } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { readImageAsDataUrl } from '@/lib/image-upload';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

const RATING_TEXT: Record<number, string> = {
  1: '很差',
  2: '较差',
  3: '一般',
  4: '满意',
  5: '超赞'
};

const REVIEW_TAGS = ['新鲜好吃', '包装完整', '配送及时', '性价比高', '团长靠谱', '还会回购'];

type ReviewProduct = {
  id: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  spec?: string;
};

function fmtPrice(p: number) {
  return p % 1 === 0 ? p.toFixed(0) : p.toFixed(1);
}

function todayText() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function normalizeOrderProduct(value: unknown): ReviewProduct | null {
  const row = ((value as { order?: unknown } | null)?.order || value) as Record<string, any> | null;
  if (!row || typeof row !== 'object') return null;
  const product = (row.product || {}) as Record<string, any>;
  return {
    id: String(product.id || row.productId || row.product_id || ''),
    name: String(product.name || row.productName || '未命名商品'),
    image: resolveImage(String(product.image || row.productImage || '')),
    price: Number(product.price || row.productPrice || 0),
    quantity: Number(product.quantity || row.quantity || 1),
    spec: String(product.spec || row.spec || '')
  };
}

function RatingRow({
  title,
  value,
  onChange
}: {
  title: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <View className='rw-rating-row'>
      <Text className='rw-rating-row__title'>{title}</Text>
      <View className='rw-rating-row__stars'>
        {Array.from({ length: 5 }).map((_, i) => (
          <View
            key={i}
            className={`rw-stars__btn ${i < value ? 'rw-stars__btn--on' : ''}`}
            onClick={() => onChange(i + 1)}
          >
            <Text className='rw-stars__icon'>★</Text>
          </View>
        ))}
      </View>
      <Text className='rw-rating-row__label'>{RATING_TEXT[value]}</Text>
    </View>
  );
}

export default function ReviewWritePage() {
  const router = useRouter();
  const orderId = String(router.params.orderId || '');
  const fallbackProductId = String(router.params.productId || '');
  const currentUser = getCurrentUser();
  const [product, setProduct] = useState<ReviewProduct | null>(null);
  const [loading, setLoading] = useState(!!orderId);
  const [productRating, setProductRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [logisticsRating, setLogisticsRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [reviewText, setReviewText] = useState('');
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setProduct(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    request<{ success?: boolean; message?: string; order?: unknown }>(
      `/api/orders/${encodeURIComponent(orderId)}`,
      { auth: false }
    )
      .then((data) => {
        if (data?.success === false) throw new Error(data.message || '订单不存在');
        setProduct(normalizeOrderProduct(data));
      })
      .catch((error) => {
        Taro.showToast({ title: error instanceof Error ? error.message : '订单加载失败', icon: 'none' });
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  const productId = product?.id || fallbackProductId;
  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    ));
  };

  const addImage = async () => {
    if (reviewImages.length >= 6) return;
    try {
      const result = await Taro.chooseImage({
        count: 6 - reviewImages.length,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const images = await Promise.all((result.tempFilePaths || []).map(readImageAsDataUrl));
      setReviewImages((prev) => [...prev, ...images].slice(0, 6));
    } catch {
      Taro.showToast({ title: '未选择图片', icon: 'none' });
    }
  };

  const removeImage = (index: number) => {
    setReviewImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!productId) {
      Taro.showToast({ title: '缺少商品信息', icon: 'none' });
      return;
    }
    if (reviewText.trim().length < 5) {
      Taro.showToast({ title: '请至少填写5个字', icon: 'none' });
      return;
    }
    setIsSubmitting(true);
    try {
      const userName = isAnonymous
        ? '匿名用户'
        : (currentUser?.name || currentUser?.nickname || currentUser?.phone || '用户');
      const userAvatar = isAnonymous ? '' : (currentUser?.avatar || '');
      const detailText = [
        reviewText.trim(),
        selectedTags.length ? `标签：${selectedTags.join('、')}` : '',
        `评分：商品${productRating}星，服务${serviceRating}星，物流${logisticsRating}星`
      ].filter(Boolean).join('\n');
      const res = await request<{ success?: boolean; message?: string }>('/api/reviews/create', {
        method: 'POST',
        data: {
          productId,
          orderId,
          userId: currentUser?.id || '',
          userName,
          userAvatar,
          reviewTime: todayText(),
          purchasedProduct: product?.name || '',
          purchasedImage: product?.image || '',
          rating: productRating,
          serviceRating,
          logisticsRating,
          tags: selectedTags,
          anonymous: isAnonymous,
          reviewText: detailText,
          reviewImages
        }
      });
      if (res?.success === false) throw new Error(res.message || '提交失败');
      Taro.showToast({ title: '评价成功', icon: 'success' });
      setTimeout(() => {
        Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/orders/index' }));
      }, 800);
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '提交失败', icon: 'none' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View className='rw-page'>
      <ScrollView scrollY className='rw-scroll'>
        <View className='rw-body'>
          <View className='rw-card'>
            {loading ? (
              <Text className='rw-loading'>订单加载中...</Text>
            ) : product ? (
              <View className='rw-product'>
                <View className='rw-product__thumb'>
                  {product.image ? (
                    <Image src={product.image} mode='aspectFill' className='rw-product__img' />
                  ) : (
                    <View className='rw-product__empty'><Text>商品</Text></View>
                  )}
                </View>
                <View className='rw-product__main'>
                  <Text className='rw-product__name'>{product.name}</Text>
                  {product.spec && <Text className='rw-product__spec'>{product.spec}</Text>}
                  <View className='rw-product__price-row'>
                    <Text className='rw-product__symbol'>¥</Text>
                    <Text className='rw-product__price'>{fmtPrice(product.price)}</Text>
                    <Text className='rw-product__qty'>x{product.quantity}</Text>
                  </View>
                </View>
              </View>
            ) : (
              <Text className='rw-loading'>暂无商品信息</Text>
            )}
          </View>

          <View className='rw-card'>
            <Text className='rw-card__title'>整体评分</Text>
            <View className='rw-rating-list'>
              <RatingRow title='商品质量' value={productRating} onChange={setProductRating} />
              <RatingRow title='团长服务' value={serviceRating} onChange={setServiceRating} />
              <RatingRow title='物流配送' value={logisticsRating} onChange={setLogisticsRating} />
            </View>
          </View>

          <View className='rw-card'>
            <View className='rw-card__head'>
              <Text className='rw-card__title rw-card__title--inline'>评价标签</Text>
              <Text className='rw-card__count'>可多选</Text>
            </View>
            <View className='rw-tags'>
              {REVIEW_TAGS.map((tag) => (
                <View
                  key={tag}
                  className={`rw-tag ${selectedTags.includes(tag) ? 'rw-tag--active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  <Text>{tag}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className='rw-card'>
            <Text className='rw-card__title'>评价内容</Text>
            <Textarea
              className='rw-textarea'
              value={reviewText}
              maxlength={500}
              placeholder='商品怎么样？物流快不快？团长服务是否满意？写下真实体验，帮其他人做决定。'
              onInput={(e) => setReviewText(e.detail.value)}
            />
            <Text className='rw-textarea__count'>{reviewText.length}/500</Text>
          </View>

          <View className='rw-card'>
            <View className='rw-card__head'>
              <Text className='rw-card__title rw-card__title--inline'>上传图片</Text>
              <Text className='rw-card__count'>{reviewImages.length}/6</Text>
            </View>
            <View className='rw-upload'>
              {reviewImages.map((img, idx) => (
                <View key={`img-${idx}`} className='rw-upload__item'>
                  <Image src={img} mode='aspectFill' className='rw-upload__img' />
                  <View className='rw-upload__remove' onClick={() => removeImage(idx)}>
                    <Text>×</Text>
                  </View>
                </View>
              ))}
              {reviewImages.length < 6 && (
                <View className='rw-upload__add' onClick={addImage}>
                  <Text className='rw-upload__add-icon'>＋</Text>
                  <Text className='rw-upload__add-label'>添加图片</Text>
                </View>
              )}
            </View>
          </View>

          <View className='rw-card'>
            <View className='rw-anonymous'>
              <View className='rw-anonymous__main'>
                <Text className='rw-anonymous__title'>匿名评价</Text>
                <Text className='rw-anonymous__desc'>开启后不会展示你的昵称和头像</Text>
              </View>
              <Switch checked={isAnonymous} color='#c43b3b' onChange={(e) => setIsAnonymous(e.detail.value)} />
            </View>
          </View>

          <View className='rw-submit-wrap'>
            <Button
              className={`rw-submit ${isSubmitting ? 'rw-submit--disabled' : ''}`}
              disabled={isSubmitting}
              loading={isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting ? '提交中...' : '发布评价'}
            </Button>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
