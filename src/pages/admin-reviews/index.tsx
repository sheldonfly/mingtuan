import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { request } from '@/lib/api';
import './index.scss';

interface ReviewItem {
  id: string;
  userName: string;
  productName: string;
  rating: number;
  content: string;
  status: 'published' | 'hidden';
  createdAt: string;
}

const STATUS_STYLE: Record<string, { text: string; bg: string; label: string }> = {
  published: { text: '#059669', bg: '#ecfdf5', label: '已显示' },
  hidden:    { text: '#6b7280', bg: '#f9fafb', label: '已隐藏' }
};

const MOCK_REVIEWS: ReviewItem[] = [
  { id: '1', userName: '李小明', productName: '丹东99草莓 1盒装', rating: 5, content: '草莓非常新鲜，甜度很高，果肉饱满，完全符合预期！下次还会购买。', status: 'published', createdAt: '2025-01-08' },
  { id: '2', userName: '王小红', productName: '手工欧包 全麦酸种', rating: 4, content: '面包口感不错，酸度适中，有嚼劲。唯一不足是包装有点简陋。', status: 'published', createdAt: '2025-01-07' },
  { id: '3', userName: '张小华', productName: '挪威三文鱼 1.2kg', rating: 2, content: '感觉没有描述那么新鲜，颜色有点暗，不是很满意。', status: 'hidden', createdAt: '2025-01-06' },
  { id: '4', userName: '陈小强', productName: '日本宇治抹茶粉', rating: 5, content: '抹茶粉颜色翠绿，香气浓郁，冲泡出来的味道非常正宗。强烈推荐！', status: 'published', createdAt: '2025-01-05' },
];

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchReviews = useCallback(async (currentPage = 1) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(currentPage), limit: '20' });
      const data = await request<{ reviews?: ReviewItem[]; list?: ReviewItem[]; pagination?: { totalPages: number; page: number }; totalPages?: number }>(`/api/admin/reviews?${qs.toString()}`, { auth: false });
      if (data) {
        setReviews(data.reviews || data.list || []);
        setTotalPages(data.pagination?.totalPages || data.totalPages || 1);
        setPage(data.pagination?.page || currentPage);
      } else {
        setReviews(MOCK_REVIEWS);
        setTotalPages(1);
      }
    } catch {
      setReviews(MOCK_REVIEWS);
      setTotalPages(1);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleToggleStatus = async (review: ReviewItem) => {
    const newStatus = review.status === 'published' ? 'hidden' : 'published';
    setTogglingId(review.id);
    try {
      await request('/api/admin/reviews', {
        method: 'PUT',
        data: { reviewId: review.id, status: newStatus },
        auth: false
      });
      Taro.showToast({ title: newStatus === 'hidden' ? '已隐藏该评价' : '已显示该评价', icon: 'success' });
      fetchReviews(page);
    } catch {
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' });
    }
    setTogglingId(null);
  };

  return (
    <View className='ar-page'>

      <ScrollView scrollY className='ar-scroll'>
        {loading ? (
          <View className='ar-skeletons'>
            {[1, 2, 3, 4].map(i => <View key={i} className='ar-skeleton' />)}
          </View>
        ) : reviews.length === 0 ? (
          <View className='ar-empty'>
            <Text className='ar-empty__icon'>💬</Text>
            <Text className='ar-empty__text'>暂无评价数据</Text>
          </View>
        ) : (
          <View className='ar-list'>
            {reviews.map(review => {
              const statusStyle = STATUS_STYLE[review.status] || STATUS_STYLE.hidden;
              return (
                <View key={review.id} className='ar-card'>
                  <View className='ar-card__top'>
                    <Text className='ar-card__user'>{review.userName}</Text>
                    <Text className='ar-card__date'>{new Date(review.createdAt).toLocaleDateString('zh-CN')}</Text>
                  </View>
                  <Text className='ar-card__product'>评价商品：{review.productName}</Text>
                  <View className='ar-card__stars'>
                    {[1, 2, 3, 4, 5].map(star => (
                      <Text key={star} className={`ar-card__star ${star <= review.rating ? 'ar-card__star--on' : 'ar-card__star--off'}`}>★</Text>
                    ))}
                  </View>
                  <Text className='ar-card__content'>{review.content}</Text>
                  <View className='ar-card__footer'>
                    <View className='ar-card__status' style={{ color: statusStyle.text, background: statusStyle.bg }}>
                      <Text>{statusStyle.label}</Text>
                    </View>
                    <View
                      className={`ar-card__toggle ${review.status === 'published' ? 'ar-card__toggle--hide' : 'ar-card__toggle--show'} ${togglingId === review.id ? 'ar-card__toggle--loading' : ''}`}
                      onClick={() => togglingId !== review.id && handleToggleStatus(review)}
                    >
                      <Text>{togglingId === review.id ? '…' : review.status === 'published' ? '👁 隐藏' : '👁 显示'}</Text>
                    </View>
                  </View>
                </View>
              );
            })}

            {totalPages > 1 && (
              <View className='ar-pager'>
                <View className={`ar-pager__btn ${page <= 1 ? 'ar-pager__btn--disabled' : ''}`} onClick={() => page > 1 && fetchReviews(page - 1)}>
                  <Text>‹ 上一页</Text>
                </View>
                <Text className='ar-pager__info'>{page} / {totalPages}</Text>
                <View className={`ar-pager__btn ${page >= totalPages ? 'ar-pager__btn--disabled' : ''}`} onClick={() => page < totalPages && fetchReviews(page + 1)}>
                  <Text>下一页 ›</Text>
                </View>
              </View>
            )}
          </View>
        )}
        <View className='ar-spacer' />
      </ScrollView>
    </View>
  );
}
