import { useState } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

interface LogisticsStep {
  time: string;
  title: string;
  description: string;
  location: string;
  isActive: boolean;
  isDone: boolean;
}

const MOCK_STEPS: LogisticsStep[] = [
  {
    time: '2025-01-15 14:30:00',
    title: '正在派送中',
    description: '快递员张师傅（138****5678）正在为您派送，请保持手机畅通',
    location: '上海市浦东新区',
    isActive: true,
    isDone: false,
  },
  {
    time: '2025-01-15 08:15:00',
    title: '到达目的地城市',
    description: '快件已到达【上海浦东集散中心】',
    location: '上海市',
    isActive: false,
    isDone: true,
  },
  {
    time: '2025-01-14 22:00:00',
    title: '运输中',
    description: '快件已从【南京中转站】发出',
    location: '南京市 → 上海市',
    isActive: false,
    isDone: true,
  },
  {
    time: '2025-01-14 10:30:00',
    title: '到达中转站',
    description: '快件已到达【南京中转站】',
    location: '南京市',
    isActive: false,
    isDone: true,
  },
  {
    time: '2025-01-14 06:00:00',
    title: '已揽收',
    description: '快件已由【大连市中山区营业点】揽收',
    location: '大连市',
    isActive: false,
    isDone: true,
  },
  {
    time: '2025-01-13 18:00:00',
    title: '已发货',
    description: '商家已发货，快递单号：SF1234567890',
    location: '大连市',
    isActive: false,
    isDone: true,
  },
];

export default function LogisticsPage() {
  const [copied, setCopied] = useState(false);

  const copyTrackingNo = () => {
    Taro.setClipboardData({ data: 'SF1234567890' }).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <View className='logi-page'>
      <ScrollView scrollY className='logi-scroll'>
        {/* Courier Info Card */}
        <View className='logi-card logi-card--courier'>
          <View className='logi-courier-top'>
            <View className='logi-courier-icon'>
              <Text>🚚</Text>
            </View>
            <View className='logi-courier-info'>
              <Text className='logi-courier-info__name'>顺丰速运</Text>
              <Text className='logi-courier-info__eta'>预计今天18:00前送达</Text>
            </View>
            <View className='logi-courier-call'>
              <Text>📞 联系</Text>
            </View>
          </View>
          <View className='logi-tracking-row'>
            <View>
              <Text className='logi-tracking-row__label'>快递单号</Text>
              <Text className='logi-tracking-row__no'>SF1234567890</Text>
            </View>
            <View
              className={`logi-copy-btn ${copied ? 'logi-copy-btn--done' : ''}`}
              onClick={copyTrackingNo}
            >
              <Text>{copied ? '✓ 已复制' : '📋 复制'}</Text>
            </View>
          </View>
        </View>

        {/* Delivery Address */}
        <View className='logi-card logi-card--address'>
          <View className='logi-addr-icon'>
            <Text>📍</Text>
          </View>
          <View className='logi-addr-info'>
            <View className='logi-addr-info__top'>
              <Text className='logi-addr-info__name'>张小明</Text>
              <Text className='logi-addr-info__phone'>138****5678</Text>
            </View>
            <Text className='logi-addr-info__detail'>
              上海市 浦东新区 张江高科技园区碧波路690号
            </Text>
          </View>
        </View>

        {/* Order Summary */}
        <View className='logi-card logi-card--goods'>
          <Text className='logi-section-title'>商品信息</Text>
          <View className='logi-goods-row'>
            <View className='logi-goods-img-wrap'>
              <Image
                className='logi-goods-img'
                src='https://mingftuan.ks3-cn-beijing.ksyuncs.com/picture/salmon.png'
                mode='aspectFill'
              />
            </View>
            <View className='logi-goods-info'>
              <Text className='logi-goods-info__name'>挪威三文鱼新鲜整条 约1.2kg</Text>
              <View className='logi-goods-info__bottom'>
                <Text className='logi-goods-info__spec'>约1.2kg × 1</Text>
                <Text className='logi-goods-info__price'>¥128.00</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Timeline */}
        <View className='logi-card logi-card--timeline'>
          <Text className='logi-section-title'>物流轨迹</Text>
          <View className='logi-timeline'>
            {MOCK_STEPS.map((step, i) => {
              const isLast = i === MOCK_STEPS.length - 1;
              return (
                <View key={i} className='logi-step'>
                  {/* Dot + Line */}
                  <View className='logi-step__rail'>
                    <View
                      className={`logi-step__dot ${step.isActive ? 'logi-step__dot--active' : step.isDone ? 'logi-step__dot--done' : ''}`}
                    />
                    {!isLast && (
                      <View
                        className={`logi-step__line ${step.isActive || step.isDone ? 'logi-step__line--done' : ''}`}
                      />
                    )}
                  </View>
                  {/* Content */}
                  <View className={`logi-step__content ${isLast ? 'logi-step__content--last' : ''}`}>
                    <View className='logi-step__head'>
                      {step.isActive && (
                        <Text className='logi-step__badge'>最新</Text>
                      )}
                      <Text
                        className={`logi-step__title ${step.isActive ? 'logi-step__title--active' : step.isDone ? '' : 'logi-step__title--pending'}`}
                      >
                        {step.title}
                      </Text>
                    </View>
                    <Text className='logi-step__desc'>{step.description}</Text>
                    <View className='logi-step__meta'>
                      <Text className='logi-step__time'>{step.time}</Text>
                      {step.location && (
                        <Text className='logi-step__loc'>📍 {step.location}</Text>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View className='logi-spacer' />
      </ScrollView>
    </View>
  );
}
