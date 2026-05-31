import { Image, ScrollView, Text, View } from '@tarojs/components';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import Taro from '@tarojs/taro';
import './index.scss';

interface TimelineItem {
  time: string;
  title: string;
  description: string;
  status: 'active' | 'done' | 'pending';
  icon: string;
}

const TIMELINE: TimelineItem[] = [
  {
    time: '2025-01-08 15:30',
    title: '售后审核通过',
    description: '您的售后申请已审核通过，退款将在1-3个工作日到账',
    status: 'active',
    icon: '✓'
  },
  {
    time: '2025-01-08 10:00',
    title: '商家处理中',
    description: '商家正在审核您的售后申请',
    status: 'done',
    icon: '⏱'
  },
  {
    time: '2025-01-07 20:15',
    title: '已提交售后',
    description: '您已提交退款申请，等待商家处理',
    status: 'done',
    icon: '📦'
  },
  {
    time: '2025-01-07 08:30',
    title: '订单签收',
    description: '您已确认收货',
    status: 'done',
    icon: '🚚'
  }
];

export default function AfterSaleDetailPage() {
  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  const callPhone = () => {
    Taro.makePhoneCall({ phoneNumber: '4001234567' }).catch(() => {});
  };

  const contactService = () => {
    Taro.showToast({ title: '功能开发中', icon: 'none' });
  };

  return (
    <View className='asd-page'>

      <ScrollView scrollY className='asd-scroll'>
        <View className='asd-body'>
          {/* 状态卡片 */}
          <View className='asd-status'>
            <View className='asd-status__row'>
              <Text className='asd-status__icon'>✓</Text>
              <Text className='asd-status__label'>退款成功</Text>
            </View>
            <Text className='asd-status__amount'>¥128.00</Text>
            <Text className='asd-status__hint'>退款将在1-3个工作日退回原支付方式</Text>
          </View>

          {/* 售后商品 */}
          <View className='asd-card'>
            <Text className='asd-card__title'>售后商品</Text>
            <View className='asd-product'>
              <View className='asd-product__thumb'>
                <Image src={PICTURE_IMAGES.salmon} mode='aspectFill' className='asd-product__img' />
              </View>
              <View className='asd-product__main'>
                <Text className='asd-product__name'>挪威三文鱼新鲜整条 约1.2kg</Text>
                <View className='asd-product__meta'>
                  <Text className='asd-product__spec'>约1.2kg × 1</Text>
                  <Text className='asd-product__price'>¥128.00</Text>
                </View>
              </View>
            </View>
          </View>

          {/* 售后信息 */}
          <View className='asd-card'>
            <Text className='asd-card__title'>售后信息</Text>
            <View className='asd-info'>
              <View className='asd-info__row'>
                <Text className='asd-info__label'>售后类型</Text>
                <View className='asd-info__badge'>
                  <Text>退款</Text>
                </View>
              </View>
              <View className='asd-info__row'>
                <Text className='asd-info__label'>退款原因</Text>
                <Text className='asd-info__value'>收到时有异味</Text>
              </View>
              <View className='asd-info__row'>
                <Text className='asd-info__label'>退款金额</Text>
                <Text className='asd-info__amount'>¥128.00</Text>
              </View>
              <View className='asd-info__row'>
                <Text className='asd-info__label'>申请时间</Text>
                <Text className='asd-info__value'>2025-01-07 20:15</Text>
              </View>
              <View className='asd-info__row'>
                <Text className='asd-info__label'>售后编号</Text>
                <Text className='asd-info__value asd-info__value--mono'>
                  AS202501070001
                </Text>
              </View>
            </View>
          </View>

          {/* 进度时间线 */}
          <View className='asd-card'>
            <Text className='asd-card__title'>售后进度</Text>
            <View className='asd-timeline'>
              {TIMELINE.map((item, i) => {
                const isLast = i === TIMELINE.length - 1;
                const dotClass =
                  item.status === 'active'
                    ? 'asd-timeline__dot--active'
                    : item.status === 'done'
                      ? 'asd-timeline__dot--done'
                      : 'asd-timeline__dot--pending';
                const titleClass =
                  item.status === 'active'
                    ? 'asd-timeline__title--active'
                    : item.status === 'done'
                      ? 'asd-timeline__title--done'
                      : 'asd-timeline__title--pending';
                const lineClass =
                  item.status === 'done'
                    ? 'asd-timeline__line--done'
                    : 'asd-timeline__line--pending';
                return (
                  <View key={`${item.title}-${i}`} className='asd-timeline__row'>
                    <View className='asd-timeline__col'>
                      <View className={`asd-timeline__dot ${dotClass}`}>
                        <Text>{item.icon}</Text>
                      </View>
                      {!isLast && <View className={`asd-timeline__line ${lineClass}`} />}
                    </View>
                    <View className={`asd-timeline__content ${isLast ? 'asd-timeline__content--last' : ''}`}>
                      <Text className={`asd-timeline__title ${titleClass}`}>
                        {item.title}
                      </Text>
                      <Text className='asd-timeline__desc'>{item.description}</Text>
                      <Text className='asd-timeline__time'>{item.time}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* 联系帮助 */}
          <View className='asd-card'>
            <Text className='asd-card__title'>需要帮助？</Text>
            <View className='asd-contact'>
              <View className='asd-contact__btn asd-contact__btn--purple' onClick={contactService}>
                <Text className='asd-contact__icon'>💬</Text>
                <Text>联系客服</Text>
              </View>
              <View className='asd-contact__btn asd-contact__btn--gray' onClick={callPhone}>
                <Text className='asd-contact__icon'>📞</Text>
                <Text>拨打电话</Text>
              </View>
            </View>
          </View>

          <View className='asd-bottom-spacer' />
        </View>
      </ScrollView>
    </View>
  );
}
