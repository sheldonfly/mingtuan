import { useState } from 'react';
import { View, Text, ScrollView, Button, Image } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { requireLogin } from '@/lib/auth-guard';
import { getCurrentUser } from '@/lib/storage';
import photoUploadIllustration from '@/assets/group/photo-upload-illustration.png';
import taskPublishIcon from '@/assets/group/task-publish-icon.png';
import groupPublishIcon from '@/assets/group/group-publish-icon.png';
import verifyShieldIcon from '@/assets/group/verify-shield-icon.png';
import formFillIcon from '@/assets/group/form-fill-icon.png';
import detailGalleryIcon from '@/assets/group/detail-gallery-icon.png';
import launchShareIcon from '@/assets/group/launch-share-icon.png';
import categoryFruitIcon from '@/assets/group/category-fruit-icon.png';
import categorySnackIcon from '@/assets/group/category-snack-icon.png';
import categoryFashionIcon from '@/assets/group/category-fashion-icon.png';
import categoryDailyIcon from '@/assets/group/category-daily-icon.png';
import categoryBeautyIcon from '@/assets/group/category-beauty-icon.png';
import categoryHomeIcon from '@/assets/group/category-home-icon.png';
import featureEntryIcon from '@/assets/group/feature-entry-icon.png';
import featurePromotionIcon from '@/assets/group/feature-promotion-icon.png';
import featureSettlementIcon from '@/assets/group/feature-settlement-icon.png';
import './index.scss';

interface UserExt {
  id?: string;
  verified?: boolean;
  faceVerified?: boolean;
  isVerified?: boolean;
}

export default function GroupPage() {
  const [user, setUser] = useState<UserExt | null>(getCurrentUser() as UserExt | null);
  const isVerified = Boolean((user?.verified && user?.faceVerified) || user?.isVerified);

  useDidShow(() => {
    setUser(getCurrentUser() as UserExt | null);
    requireLogin();
  });

  const steps = [
    { image: photoUploadIllustration, label: '拍照上传', desc: '拍摄商品照片' },
    { image: formFillIcon, label: '填写信息', desc: '名称、价格、库存' },
    { image: detailGalleryIcon, label: '添加详情', desc: '商品描述和图片' },
    { image: launchShareIcon, label: '一键开团', desc: '发布并分享' }
  ];

  const quickTemplates = [
    { name: '生鲜水果', image: categoryFruitIcon, tone: 'green' },
    { name: '零食食品', image: categorySnackIcon, tone: 'amber' },
    { name: '服饰鞋包', image: categoryFashionIcon, tone: 'pink' },
    { name: '日用百货', image: categoryDailyIcon, tone: 'blue' },
    { name: '美妆个护', image: categoryBeautyIcon, tone: 'purple' },
    { name: '家居家装', image: categoryHomeIcon, tone: 'orange' }
  ];

  const merchantFeatures = [
    { title: '零门槛入驻', desc: '无需押金，免费开团', image: featureEntryIcon },
    { title: '智能推广', desc: 'AI 助力商品曝光', image: featurePromotionIcon },
    { title: '极速结算', desc: '订单完成即刻到账', image: featureSettlementIcon }
  ];

  const handlePublishTask = () => {
    if (!requireLogin()) return;
    if (!isVerified) {
      Taro.navigateTo({ url: '/pages/verify/index' });
    } else {
      Taro.navigateTo({ url: '/pages/task-publish/index' });
    }
  };

  const handleStartGroup = () => {
    if (!requireLogin()) return;
    if (!isVerified) {
      Taro.navigateTo({ url: '/pages/verify/index' });
    } else {
      Taro.navigateTo({ url: '/pages/group-publish/index?mode=merchant' });
    }
  };

  const handleTemplate = (name: string) => {
    if (!requireLogin()) return;
    Taro.navigateTo({ url: `/pages/category/index?name=${encodeURIComponent(name)}` });
  };

  return (
    <View className="group-page">
      <ScrollView scrollY className="group-page__scroll">
        {/* ★ 发布任务 Hero */}
        <View className="group-hero group-hero--violet">
          <View className="group-hero__bg">
            <View className="group-hero__circle group-hero__circle--tr" />
            <View className="group-hero__circle group-hero__circle--bl" />
          </View>
          <View className="group-hero__inner">
            <View className="group-hero__title-row">
              <Text className="group-hero__title">发布任务</Text>
              <View className="group-hero__badge">
                <Text>NEW</Text>
              </View>
            </View>
            <Text className="group-hero__desc">发布悬赏任务，自定义分账规则，多方协作</Text>
            {!isVerified && (
              <View className="group-hero__notice">
                <Image className="group-hero__notice-icon" src={verifyShieldIcon} mode="aspectFit" />
                <Text className="group-hero__notice-text">需完成实名认证后发布</Text>
              </View>
            )}
            <Button
              className="group-hero__cta group-hero__cta--violet"
              onClick={handlePublishTask}
              hoverClass="group-hero__cta--hover"
            >
              <Image className="group-hero__cta-icon" src={taskPublishIcon} mode="aspectFit" />
              <Text>{isVerified ? '立即发布' : '去认证并发布'}</Text>
              <Text className="group-hero__cta-chevron">›</Text>
            </Button>
          </View>
        </View>

        {/* 立即开团 Hero */}
        <View className="group-hero group-hero--orange">
          <View className="group-hero__bg">
            <View className="group-hero__circle group-hero__circle--tr" />
            <View className="group-hero__circle group-hero__circle--bl" />
          </View>
          <View className="group-hero__inner">
            <Text className="group-hero__title">发起新团购</Text>
            <Text className="group-hero__desc">上传商品、设置价格、一键分享</Text>
            {!isVerified && (
              <View className="group-hero__notice">
                <Image className="group-hero__notice-icon" src={verifyShieldIcon} mode="aspectFit" />
                <Text className="group-hero__notice-text">需完成实名认证后发起</Text>
              </View>
            )}
            <Button
              className="group-hero__cta group-hero__cta--orange"
              onClick={handleStartGroup}
              hoverClass="group-hero__cta--hover"
            >
              <Image className="group-hero__cta-icon" src={groupPublishIcon} mode="aspectFit" />
              <Text>{isVerified ? '立即开团' : '去认证并开团'}</Text>
              <Text className="group-hero__cta-chevron">›</Text>
            </Button>
          </View>
        </View>

        {/* Steps */}
        <View className="group-section">
          <Text className="group-section__title">开团流程</Text>
          <View className="group-steps">
            {steps.map((step) => (
              <View key={step.label} className="group-step">
                <View className="group-step__icon group-step__icon--image">
                  <Image className="group-step__image" src={step.image} mode="aspectFill" />
                </View>
                <Text className="group-step__label">{step.label}</Text>
                <Text className="group-step__desc">{step.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Quick Templates */}
        <View className="group-section">
          <Text className="group-section__title">快速选择品类</Text>
          <View className="group-templates">
            {quickTemplates.map((tpl) => (
              <View
                key={tpl.name}
                className={`group-template group-template--${tpl.tone}`}
                onClick={() => handleTemplate(tpl.name)}
              >
                <Image className="group-template__icon" src={tpl.image} mode="aspectFit" />
                <Text className="group-template__name">{tpl.name}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Merchant Features */}
        <View className="group-section group-section--last">
          <Text className="group-section__title">团长专属权益</Text>
          <View className="group-features">
            {merchantFeatures.map((feature) => (
              <View key={feature.title} className="group-feature">
                <View className="group-feature__icon">
                  <Image className="group-feature__image" src={feature.image} mode="aspectFit" />
                </View>
                <View className="group-feature__body">
                  <Text className="group-feature__title">{feature.title}</Text>
                  <Text className="group-feature__desc">{feature.desc}</Text>
                </View>
                <Text className="group-feature__chevron">›</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="group-page__bottom-spacer" />
      </ScrollView>
    </View>
  );
}
