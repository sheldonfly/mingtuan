import { useEffect, useRef, useState, useCallback } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { resolveImage } from '@/lib/image-resolver';
import { getCurrentUser } from '@/lib/storage';
import { isMerchantSubscribed, toggleMerchantSubscription } from '@/lib/subscriptions';
import './index.scss';

type DetailTab = '详情' | '商品' | '晒单' | '跟团记录';

interface GroupRecord {
  id: string;
  userName: string;
  userAvatar?: string;
  date: string;
  productName: string;
  spec?: string;
  productPrice: number;
  quantity: number;
}

interface ProductReview {
  id: string;
  userName: string;
  userAvatar?: string;
  date: string;
  rating: number;
  text: string;
  images: string[];
}

interface Product {
  id: string;
  name: string;
  images: string[];
  price: number;
  originalPrice?: number;
  description?: string;
  richDescription: string[];
  detailImages: string[];
  merchant: {
    id: string;
    name: string;
    avatar: string;
    tags: string[];
    intro: string;
  };
}

interface MerchantProduct {
  id: string;
  groupBuyId: string;
  name: string;
  image: string;
  category: string;
  price: number;
  sales: number;
}

const MEMBER_BENEFITS = [
  { icon: '🎁', title: '专属优惠', desc: '会员专属折扣' },
  { icon: '🚚', title: '免费配送', desc: '不限金额包邮' },
  { icon: '🌟', title: '积分加倍', desc: '消费双倍积分' },
  { icon: '🎯', title: '优先购买', desc: '新品优先权' },
];

const MOCK_PRODUCT: Product = {
  id: 'p1',
  name: '丹东99草莓 精品礼盒装',
  images: ['https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/strawberry.png'],
  price: 49.9,
  originalPrice: 68.0,
  richDescription: [
    '🍓 精品草莓，直送到家',
    '采用丹东最知名的99草莓品种，每颗都经过严格筛选。',
    '💡 新鲜直达',
    '从产地直接空运，确保最短时间内送达您手中，保留最佳口感。',
  ],
  detailImages: ['https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/strawberry.png'],
  merchant: {
    id: 'm1',
    name: '甜蜜农场团长',
    avatar: 'https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/strawberry.png',
    tags: ['🍓 水果达人', '⭐ 信誉团长', '🚚 极速发货'],
    intro: '专注精选水果10年，每一颗都是对品质的承诺。为您挑选全国最优质的时令水果，让每个家庭都能享受到最新鲜的美味。',
  },
};

const USER_COLORS = ['#f97316', '#8b5cf6', '#06b6d4', '#10b981', '#ef4444', '#3b82f6'];

const MERCHANT_PRODUCT_CATEGORIES = ['热卖', '生鲜', '食品', '服饰', '百货', '其他'];

function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [value];
  }
}

export default function GroupDetailPage() {
  const router = useRouter();
  const groupBuyId = String(router.params.id || '');
  const user = getCurrentUser();
  const viewedGroupRef = useRef('');
  const [product, setProduct] = useState<Product>(MOCK_PRODUCT);
  const [records, setRecords] = useState<GroupRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DetailTab>('详情');
  const [activeReviewTag, setActiveReviewTag] = useState(0);
  const [subscribed, setSubscribed] = useState(false);
  const [buyType, setBuyType] = useState<'normal' | 'presale' | 'lottery'>('normal');
  const [ownerUserId, setOwnerUserId] = useState<string>('');
  const [groupBuyStatus, setGroupBuyStatus] = useState<string>('in_progress');
  const [presaleShipDate, setPresaleShipDate] = useState<string>('');
  const [scrollIntoView, setScrollIntoView] = useState('');
  const [merchantProducts, setMerchantProducts] = useState<MerchantProduct[]>([]);
  const [merchantProductCategory, setMerchantProductCategory] = useState('热卖');
  const [buySubmitting, setBuySubmitting] = useState(false);

  // Section refs (top offsets for sticky tab logic)
  const [sectionOffsets, setSectionOffsets] = useState<Record<string, number>>({});
  const scrollTopRef = useRef(0);

  useDidShow(() => {
    fetchGroupBuy();
    setSubscribed(isMerchantSubscribed(product.merchant.id));
  });

  useEffect(() => {
    setSubscribed(isMerchantSubscribed(product.merchant.id));
  }, [product.merchant.id]);

  useEffect(() => {
    if (!groupBuyId || viewedGroupRef.current === groupBuyId) return;
    viewedGroupRef.current = groupBuyId;
    void request(
      `/api/group-buys/${encodeURIComponent(groupBuyId)}/view`,
      { method: 'POST', data: { userId: user?.id || '' }, auth: false }
    ).catch(() => {});
  }, [groupBuyId, user?.id]);

  useEffect(() => {
    void fetchRecords();
    void fetchReviews(product.id);
  }, [groupBuyId, product.id]);

  const normalizeMerchantProducts = (value: unknown): MerchantProduct[] => {
    const rows = Array.isArray(value)
      ? value
      : ((value as { data?: unknown } | null)?.data);
    if (!Array.isArray(rows)) return [];
    return rows.map((item, index) => {
      const row = item as Record<string, any>;
      const images = parseStringList(row.images);
      return {
        id: String(row.id || `merchant-product-${index}`),
        groupBuyId: String(row.groupBuyId || row.group_buy_id || ''),
        name: String(row.name || '未命名商品'),
        image: resolveImage(String(images[0] || '')),
        category: String(row.category || row.categoryTag || '其他'),
        price: Number(row.price || 0),
        sales: Number(row.followerCount || row.groupCurrentSize || 0)
      };
    }).filter((item) => item.id && item.name);
  };

  const fetchMerchantProducts = useCallback(async (merchantId: string) => {
    if (!merchantId) return;
    try {
      const data = await request<unknown>(
        `/api/products?merchantId=${encodeURIComponent(merchantId)}`,
        { auth: false }
      );
      setMerchantProducts(normalizeMerchantProducts(data));
    } catch {
      setMerchantProducts([]);
    }
  }, []);

  useEffect(() => {
    void fetchMerchantProducts(product.merchant.id);
  }, [fetchMerchantProducts, product.merchant.id]);

  const measureSectionOffsets = useCallback(() => {
    const query = Taro.createSelectorQuery();
    query.select('.gd-scroll').boundingClientRect();
    query.select('#sec-detail').boundingClientRect();
    query.select('#sec-products').boundingClientRect();
    query.select('#sec-reviews').boundingClientRect();
    query.select('#sec-records').boundingClientRect();
    query.exec((res) => {
      const [scrollRect, detailRect, productsRect, reviewsRect, recordsRect] = res || [];
      if (!scrollRect || !detailRect || !productsRect || !reviewsRect || !recordsRect) return;
      const currentTop = scrollTopRef.current;
      const baseTop = Number(scrollRect.top || 0);
      setSectionOffsets({
        '详情': Math.max(0, currentTop + Number(detailRect.top || 0) - baseTop),
        '商品': Math.max(0, currentTop + Number(productsRect.top || 0) - baseTop),
        '晒单': Math.max(0, currentTop + Number(reviewsRect.top || 0) - baseTop),
        '跟团记录': Math.max(0, currentTop + Number(recordsRect.top || 0) - baseTop)
      });
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(measureSectionOffsets, 350);
    return () => clearTimeout(timer);
  }, [
    measureSectionOffsets,
    product.images.length,
    product.detailImages.length,
    product.richDescription.length,
    merchantProducts.length,
    recordsLoading
  ]);

  const fetchGroupBuy = async () => {
    if (!groupBuyId) return;
    try {
      const data = await request<any>(
        `/api/group-buys/${encodeURIComponent(groupBuyId)}`,
        { auth: false }
      );
      const gb = data?.data || data;
      if (gb && typeof gb === 'object') {
        if (gb.buyType) setBuyType(gb.buyType);
        if (gb.salesMode === 'presale') setBuyType('presale');
        if (gb.salesMode === 'lottery') setBuyType('lottery');
        if (gb.publisherUserId) setOwnerUserId(String(gb.publisherUserId));
        if (gb.ownerUserId) setOwnerUserId(String(gb.ownerUserId));
        if (gb.leaderId) setOwnerUserId(String(gb.leaderId));
        if (gb.status) setGroupBuyStatus(String(gb.status));
        if (gb.presaleShipDate) setPresaleShipDate(String(gb.presaleShipDate));
        const productImages = parseStringList(gb.productImages);
        const detailImages = parseStringList(gb.detailImages);
        const richDescription = parseStringList(gb.richDescription);
        if (gb.productName || productImages.length > 0) {
          const merchantTags = parseStringList(gb.merchantTags);
          setProduct((prev) => {
            const merchantName = String(gb.merchantName || gb.leaderName || prev.merchant.name);
            const merchantAvatar = resolveImage(String(gb.merchantAvatar || gb.leaderAvatar || prev.merchant.avatar || ''));
            const merchantIntro = String(gb.merchantIntro || gb.leaderIntro || prev.merchant.intro || '这个团长还没有填写个人介绍');
            return {
              ...prev,
              id: String(gb.productId || prev.id),
              name: String(gb.productName || gb.title || prev.name),
              images: productImages.length > 0 ? productImages : prev.images,
              price: Number(gb.groupPrice || gb.productPrice || prev.price),
              originalPrice: Number(gb.originalPrice || gb.productOriginalPrice || prev.originalPrice || 0),
              description: String(gb.productDescription || gb.description || prev.description || ''),
              richDescription: richDescription.length > 0 ? richDescription : prev.richDescription,
              detailImages: detailImages.length > 0 ? detailImages : prev.detailImages,
              merchant: {
                ...prev.merchant,
                id: String(gb.merchantId || prev.merchant.id),
                name: merchantName,
                avatar: merchantAvatar,
                intro: merchantIntro,
                tags: merchantTags.length > 0 ? merchantTags : prev.merchant.tags
              }
            };
          });
        }
      }
    } catch {}
  };

  const isOwner = !!user?.id && !!ownerUserId && String(user.id) === ownerUserId;

  const onClose = () => {
    if (!groupBuyId) return;
    Taro.showModal({
      title: '确认截团',
      content: '截团后不再接受新订单，是否继续？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const data = await request<{ success: boolean; message?: string }>(
            `/api/group-buys/${encodeURIComponent(groupBuyId)}/close`,
            { method: 'PUT', data: { reason: '团长手动截团' } }
          );
          if (data?.success) {
            Taro.showToast({ title: '已截团', icon: 'success' });
            setGroupBuyStatus('closed');
          } else {
            Taro.showToast({ title: data?.message || '截团失败', icon: 'none' });
          }
        } catch {
          Taro.showToast({ title: '截团失败', icon: 'none' });
        }
      }
    });
  };

  const normalizeRecords = (value: unknown): GroupRecord[] => {
    const rows = Array.isArray(value)
      ? value
      : ((value as { data?: unknown } | null)?.data);
    if (!Array.isArray(rows)) return [];
    return rows.map((item, index) => {
      const row = item as Record<string, any>;
      return {
        id: String(row.id || `record-${index}`),
        userName: String(row.userName || '用户'),
        userAvatar: row.userAvatar ? resolveImage(String(row.userAvatar)) : '',
        date: String(row.date || row.createdAt || ''),
        productName: String(row.productName || product.name),
        spec: String(row.spec || ''),
        productPrice: Number(row.productPrice || product.price || 0),
        quantity: Number(row.quantity || 1)
      };
    }).filter((item) => item.id);
  };

  const normalizeReviews = (value: unknown): ProductReview[] => {
    const rows = Array.isArray(value)
      ? value
      : ((value as { data?: unknown } | null)?.data);
    if (!Array.isArray(rows)) return [];
    return rows.map((item, index) => {
      const row = item as Record<string, any>;
      const images = parseStringList(row.reviewImages).map(resolveImage);
      return {
        id: String(row.id || `review-${index}`),
        userName: String(row.userName || '用户'),
        userAvatar: row.userAvatar ? resolveImage(String(row.userAvatar)) : '',
        date: String(row.reviewTime || row.createdAt || ''),
        rating: Number(row.rating || 5),
        text: String(row.reviewText || ''),
        images
      };
    }).filter((item) => item.id && item.text);
  };

  const fetchRecords = async () => {
    setRecordsLoading(true);
    try {
      const url = groupBuyId
        ? `/api/group-buys/${encodeURIComponent(groupBuyId)}/records`
        : `/api/products/${encodeURIComponent(product.id)}/group-records`;
      const data = await request<unknown>(
        url,
        { auth: false }
      );
      setRecords(normalizeRecords(data));
    } catch {
      setRecords([]);
    }
    setRecordsLoading(false);
  };

  const fetchReviews = async (productId: string) => {
    if (!productId) return;
    setReviewsLoading(true);
    try {
      const data = await request<unknown>(
        `/api/products/${encodeURIComponent(productId)}/reviews`,
        { auth: false }
      );
      setReviews(normalizeReviews(data));
    } catch {
      setReviews([]);
    }
    setReviewsLoading(false);
  };

  const onSubscribe = async () => {
    const next = await toggleMerchantSubscription(
      {
        id: product.merchant.id,
        name: product.merchant.name,
        avatar: product.merchant.avatar
      },
      user?.id || 'u1'
    );
    setSubscribed(next);
    Taro.showToast({ title: next ? '已订阅' : '已取消订阅', icon: 'none' });
  };

  const previewImages = (images: string[], index: number) => {
    const urls = images.map(resolveImage).filter(Boolean);
    if (urls.length === 0) return;
    Taro.previewImage({
      current: urls[Math.min(index, urls.length - 1)],
      urls
    });
  };

  const showComingSoon = () => {
    Taro.showToast({ title: '功能开发中，敬请期待', icon: 'none' });
  };

  const handleJoinGroup = async () => {
    if (buySubmitting) return;
    const currentUser = getCurrentUser();
    if (!currentUser?.id) {
      Taro.showModal({
        title: '请先登录',
        content: '登录后才能跟团购买',
        confirmText: '去登录',
        success: (res) => {
          if (res.confirm) Taro.navigateTo({ url: '/pages/login/index' });
        }
      });
      return;
    }
    if (!groupBuyId) {
      Taro.showToast({ title: '团购不存在', icon: 'none' });
      return;
    }
    if (groupBuyStatus !== 'in_progress' && groupBuyStatus !== 'active') {
      Taro.showToast({ title: '当前团购已结束', icon: 'none' });
      return;
    }

    setBuySubmitting(true);
    Taro.navigateTo({ url: `/pages/group-checkout/index?id=${encodeURIComponent(groupBuyId)}` })
      .catch(() => Taro.showToast({ title: '无法打开支付页', icon: 'none' }))
      .finally(() => setBuySubmitting(false));
  };

  const handleScroll = useCallback((e: any) => {
    const top: number = e?.detail?.scrollTop ?? 0;
    scrollTopRef.current = top;

    // Update active tab based on section positions
    const threshold = 28;
    if (sectionOffsets['跟团记录'] !== undefined && top >= sectionOffsets['跟团记录'] - threshold) {
      setActiveTab('跟团记录');
    } else if (sectionOffsets['晒单'] !== undefined && top >= sectionOffsets['晒单'] - threshold) {
      setActiveTab('晒单');
    } else if (sectionOffsets['商品'] !== undefined && top >= sectionOffsets['商品'] - threshold) {
      setActiveTab('商品');
    } else {
      setActiveTab('详情');
    }
  }, [sectionOffsets]);

  const scrollToSection = (tab: DetailTab) => {
    setActiveTab(tab);
    const idMap: Record<DetailTab, string> = {
      '详情': 'sec-detail',
      '商品': 'sec-products',
      '晒单': 'sec-reviews',
      '跟团记录': 'sec-records'
    };
    setScrollIntoView(idMap[tab]);
    setTimeout(() => setScrollIntoView(''), 300);
  };

  const formatPrice = (price: number) =>
    price % 1 === 0 ? price.toFixed(0) : price.toFixed(1);

  const hasEmoji = (text: string) => /^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u.test(text);

  const DETAIL_TABS: DetailTab[] = ['详情', '商品', '晒单', '跟团记录'];
  const displayedMerchantProducts = merchantProductCategory === '热卖'
    ? merchantProducts
    : merchantProducts.filter((item) => item.category === merchantProductCategory);
  const reviewTags = [
    { label: '全部', count: reviews.length },
    { label: '好评', count: reviews.filter((item) => item.rating >= 4).length },
    { label: '图片', count: reviews.filter((item) => item.images.length > 0).length }
  ];
  const activeReviewLabel = reviewTags[activeReviewTag]?.label || '全部';
  const displayedReviews = activeReviewLabel === '好评'
    ? reviews.filter((item) => item.rating >= 4)
    : activeReviewLabel === '图片'
      ? reviews.filter((item) => item.images.length > 0)
      : reviews;

  return (
    <View className='gd-page'>
      {/* Sticky Tabs */}
      <View className='gd-sticky-tabs'>
        {DETAIL_TABS.map(tab => (
          <View
            key={tab}
            className={`gd-sticky-tab ${activeTab === tab ? 'gd-sticky-tab--active' : ''}`}
            onClick={() => scrollToSection(tab)}
          >
            <Text>{tab}</Text>
            {activeTab === tab && <View className='gd-sticky-tab__bar' />}
          </View>
        ))}
      </View>

      {/* Scrollable Content */}
      <ScrollView
        scrollY
        className='gd-scroll'
        onScroll={handleScroll}
        scrollIntoView={scrollIntoView}
        scrollWithAnimation
        enhanced
        showScrollbar={false}
      >
        {/* S1 - Merchant Info */}
        <View id='sec-detail' className='gd-section'>
          <View className='gd-card'>
            <View className='gd-merchant'>
              <View className='gd-merchant__avatar-wrap'>
                {product.merchant.avatar ? (
                  <Image
                    className='gd-merchant__avatar'
                    src={product.merchant.avatar}
                    mode='aspectFill'
                  />
                ) : (
                  <View className='gd-merchant__avatar gd-merchant__avatar--fallback'>
                    <Text>{product.merchant.name.slice(0, 1) || '团'}</Text>
                  </View>
                )}
              </View>
              <View className='gd-merchant__info'>
                <Text className='gd-merchant__name'>{product.merchant.name}</Text>
              </View>
              <View
                className={`gd-subscribe-btn ${subscribed ? 'gd-subscribe-btn--on' : ''}`}
                onClick={onSubscribe}
              >
                <Text>{subscribed ? '✓ 已订阅' : '+ 订阅'}</Text>
              </View>
            </View>
            <View className='gd-tags'>
              {product.merchant.tags.map(tag => (
                <Text key={tag} className='gd-tag'>{tag}</Text>
              ))}
            </View>
          </View>
        </View>

        {/* S2 - Merchant Intro */}
        <View className='gd-section'>
          <View className='gd-card'>
            <Text className='gd-card__title'>团长介绍</Text>
            <Text className='gd-card__body'>{product.merchant.intro}</Text>
          </View>
        </View>

        {/* Sticky Anchor (place before member benefits) */}
        <View className='gd-sticky-anchor' />
        <View className='gd-card-separator' />

        {/* S3 - Member Benefits */}
        <View id='sec-products' className='gd-section'>
          <View className='gd-card'>
            <Text className='gd-card__title'>会员权益</Text>
            <View className='gd-benefits'>
              {MEMBER_BENEFITS.map((b, i) => (
                <View key={i} className='gd-benefit-item'>
                  <Text className='gd-benefit-item__icon'>{b.icon}</Text>
                  <Text className='gd-benefit-item__title'>{b.title}</Text>
                  <Text className='gd-benefit-item__desc'>{b.desc}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* S4 - Product Image Carousel */}
        <View className='gd-section'>
          <Text className='gd-float-title'>本团商品</Text>
          <ScrollView scrollX className='gd-img-scroll' showScrollbar={false}>
            {product.images.map((img, i) => (
              <View
                key={i}
                className='gd-img-item'
                onClick={() => previewImages(product.images, i)}
              >
                <Image className='gd-img-item__img' src={img} mode='aspectFill' />
              </View>
            ))}
          </ScrollView>
        </View>

        {/* S5 - Product Description */}
        <View className='gd-section'>
          <View className='gd-card'>
            <Text className='gd-card__title'>商品介绍</Text>
            {product.richDescription.map((item, i) => (
              <View key={i} className={i > 0 ? 'gd-desc-item' : ''}>
                {hasEmoji(item) ? (
                  <Text className='gd-desc-heading'>{item}</Text>
                ) : (
                  <Text className='gd-desc-text'>{item}</Text>
                )}
              </View>
            ))}
            <View className='gd-detail-imgs'>
              {product.detailImages.map((img, i) => (
                <View
                  key={i}
                  className='gd-detail-img-wrap'
                  onClick={() => previewImages(product.detailImages, i)}
                >
                  <Image className='gd-detail-img' src={img} mode='widthFix' />
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* S6 - Products Section (JD-style) */}
        <View className='gd-section'>
          <View className='gd-float-title-row'>
            <Text className='gd-float-title'>本团全部商品</Text>
          </View>
          <View className='gd-product-panel'>
            {/* Left sidebar */}
            <View className='gd-cat-sidebar'>
              {MERCHANT_PRODUCT_CATEGORIES.map((cat) => (
                <View
                  key={cat}
                  className={`gd-cat-item ${merchantProductCategory === cat ? 'gd-cat-item--active' : ''}`}
                  onClick={() => setMerchantProductCategory(cat)}
                >
                  <Text>{cat}</Text>
                </View>
              ))}
            </View>
            {/* Right product grid */}
            <ScrollView scrollY className='gd-product-grid-scroll' showScrollbar={false}>
              {displayedMerchantProducts.length > 0 ? (
                <View className='gd-product-grid'>
                  {displayedMerchantProducts.map((p) => (
                    <View
                      key={p.id}
                      className='gd-prd-card'
                      onClick={() => {
                        if (p.groupBuyId) {
                          Taro.navigateTo({ url: `/pages/group-detail/index?id=${encodeURIComponent(p.groupBuyId)}` });
                        }
                      }}
                    >
                      <View className='gd-prd-img-wrap'>
                        {p.image ? (
                          <Image className='gd-prd-img' src={p.image} mode='aspectFill' />
                        ) : (
                          <View className='gd-prd-img gd-prd-img--fallback'>
                            <Text>{p.category.slice(0, 1) || '商'}</Text>
                          </View>
                        )}
                      </View>
                      <View className='gd-prd-info'>
                        <Text className='gd-prd-info__name'>{p.name}</Text>
                        <Text className='gd-prd-info__price'>¥{formatPrice(p.price)}</Text>
                        <Text className='gd-prd-info__sales'>已售 {p.sales} 件</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View className='gd-product-empty'>
                  <Text>暂无该分类商品</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>

        {/* S7 - Reviews */}
        <View id='sec-reviews' className='gd-section'>
          <View className='gd-card'>
            <View className='gd-reviews-head'>
              <Text className='gd-card__title'>买家晒单</Text>
            </View>
            <View className='gd-review-filter-row'>
              <ScrollView scrollX className='gd-review-tags-scroll' showScrollbar={false}>
                {reviewTags.map((tag, i) => (
                  <View
                    key={tag.label}
                    className={`gd-review-tag ${activeReviewTag === i ? 'gd-review-tag--active' : ''}`}
                    onClick={() => setActiveReviewTag(i)}
                  >
                    <Text>{tag.label}({tag.count})</Text>
                  </View>
                ))}
              </ScrollView>
              <Text className='gd-review-more' onClick={() => Taro.navigateTo({ url: '/pages/review-list/index' })}>
                查看全部 &gt;
              </Text>
            </View>
            {reviewsLoading ? (
              <View className='gd-empty-line'>
                <Text>晒单加载中...</Text>
              </View>
            ) : displayedReviews.length > 0 ? (
              <View className='gd-review-list'>
                {displayedReviews.map((r, i) => (
                  <View key={r.id} className={`gd-review-item ${i < displayedReviews.length - 1 ? 'gd-review-item--bordered' : ''}`}>
                    <View className='gd-review-user'>
                      {r.userAvatar ? (
                        <Image className='gd-review-avatar' src={r.userAvatar} mode='aspectFill' />
                      ) : (
                        <View
                          className='gd-review-avatar'
                          style={{ backgroundColor: USER_COLORS[i % USER_COLORS.length] }}
                        >
                          <Text>{r.userName.slice(0, 1)}</Text>
                        </View>
                      )}
                      <View className='gd-review-user-info'>
                        <View className='gd-review-user-info__top'>
                          <Text className='gd-review-user-info__name'>{r.userName}</Text>
                          <Text className='gd-review-user-info__date'>{r.date}</Text>
                        </View>
                        <View className='gd-stars'>
                          {Array.from({ length: Math.max(1, Math.min(5, r.rating)) }).map((_, si) => (
                            <Text key={si} className='gd-star'>★</Text>
                          ))}
                        </View>
                      </View>
                    </View>
                    <Text className='gd-review-text'>{r.text}</Text>
                    {r.images.length > 0 && (
                      <View className='gd-review-images'>
                        {r.images.slice(0, 3).map((img, imgIndex) => (
                          <Image
                            key={`${img}-${imgIndex}`}
                            className='gd-review-image'
                            src={img}
                            mode='aspectFill'
                            onClick={() => previewImages(r.images, imgIndex)}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                ))}
              </View>
            ) : (
              <View className='gd-empty-line'>
                <Text>暂无买家晒单</Text>
              </View>
            )}
          </View>
        </View>

        {/* S8 - Group Records */}
        <View id='sec-records' className='gd-section gd-section--last'>
          <View className='gd-card'>
            <View className='gd-records-head'>
              <Text className='gd-card__title'>跟团记录</Text>
              <Text className='gd-records-count'>{recordsLoading ? '-' : records.length}</Text>
            </View>
            {recordsLoading ? (
              <View className='gd-records-skel'>
                {[1, 2, 3, 4, 5].map(i => (
                  <View key={i} className='gd-skel-row'>
                    <View className='gd-skel-avatar' />
                    <View className='gd-skel-lines'>
                      <View className='gd-skel-line' />
                      <View className='gd-skel-line gd-skel-line--short' />
                    </View>
                  </View>
                ))}
              </View>
            ) : records.length > 0 ? (
              <View className='gd-record-list'>
                {records.map((rec, i) => (
                  <View key={rec.id} className={`gd-record-item ${i < records.length - 1 ? 'gd-record-item--bordered' : ''}`}>
                    {rec.userAvatar ? (
                      <Image className='gd-record-avatar' src={rec.userAvatar} mode='aspectFill' />
                    ) : (
                      <View
                        className='gd-record-avatar'
                        style={{ backgroundColor: USER_COLORS[i % USER_COLORS.length] }}
                      >
                        <Text>{rec.userName.slice(0, 1)}</Text>
                      </View>
                    )}
                    <View className='gd-record-info'>
                      <View className='gd-record-info__top'>
                        <Text className='gd-record-info__name'>{rec.userName}</Text>
                        <Text className='gd-record-info__date'>{rec.date}</Text>
                      </View>
                      <View className='gd-record-info__bottom'>
                        <Text className='gd-record-info__product'>
                          {rec.productName}{rec.spec ? ` ${rec.spec}` : ''}
                        </Text>
                        <Text className='gd-record-info__price'>
                          ¥{formatPrice(rec.productPrice)} × {rec.quantity}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View className='gd-empty-line'>
                <Text>暂无跟团记录</Text>
              </View>
            )}
          </View>
        </View>

        <View className='gd-spacer' />
      </ScrollView>

      {/* Bottom Action Bar */}
      {(buyType === 'presale' || buyType === 'lottery') && (
        <View className='gd-detail-tag-row'>
          {buyType === 'presale' && (
            <Text className='gd-detail-tag gd-detail-tag--presale'>
              ⏰ 预售{presaleShipDate ? ` · ${presaleShipDate} 发货` : ''}
            </Text>
          )}
          {buyType === 'lottery' && (
            <Text className='gd-detail-tag gd-detail-tag--lottery'>🎁 抽奖团购</Text>
          )}
        </View>
      )}
      <View className='gd-action-bar'>
        {isOwner && groupBuyStatus === 'in_progress' && (
          <View className='gd-action-share' onClick={showComingSoon}>
            <Text>× 截团</Text>
          </View>
        )}
        <View className='gd-action-share' onClick={showComingSoon}>
          <Text>⌘ 帮卖</Text>
        </View>
        <View className='gd-action-share' onClick={showComingSoon}>
          <Text>⎋ 分享</Text>
        </View>
        {buyType === 'lottery' ? (
          <View
            className='gd-buy-btn'
            onClick={() => groupBuyId && Taro.navigateTo({ url: `/pages/lottery-detail/index?id=${encodeURIComponent(groupBuyId)}` })}
          >
            <Text className='gd-buy-btn__sym'>🎁</Text>
            <Text className='gd-buy-btn__label'>去抽奖</Text>
          </View>
        ) : (
          <View className={`gd-buy-btn${buySubmitting ? ' gd-buy-btn--disabled' : ''}`} onClick={handleJoinGroup}>
            <Text className='gd-buy-btn__sym'>¥</Text>
            <Text className='gd-buy-btn__price'>{formatPrice(product.price)}</Text>
            <Text className='gd-buy-btn__label'>
              {buySubmitting ? '处理中' : buyType === 'presale' ? '预订' : '去跟团'}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
