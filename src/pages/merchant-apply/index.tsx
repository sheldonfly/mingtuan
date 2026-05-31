import { useState } from 'react';
import { View, Text, Input, Textarea } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

const CATEGORIES = [
  '生鲜水果',
  '海鲜水产',
  '烘焙面点',
  '进口食品',
  '服饰百货',
  '乳品饮料',
  '粮油调味',
  '滋补养生',
];

interface MerchantForm {
  storeName: string;
  contactName: string;
  contactPhone: string;
  category: string;
  description: string;
  address: string;
  license: string;
}

export default function MerchantApplyPage() {
  const user = getCurrentUser();
  const [form, setForm] = useState<MerchantForm>({
    storeName: '',
    contactName: user?.name || '',
    contactPhone: user?.phone || '',
    category: '',
    description: '',
    address: '',
    license: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const updateForm = <K extends keyof MerchantForm>(key: K, value: MerchantForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const canSubmit =
    !!form.storeName &&
    !!form.contactName &&
    !!form.contactPhone &&
    !!form.category &&
    !!form.description;

  const handleSubmit = () => {
    if (!canSubmit) {
      setError('请填写所有必填项');
      return;
    }
    if (form.contactPhone.length !== 11) {
      setError('请输入正确的手机号码');
      return;
    }
    setSubmitting(true);
    setError('');
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 1500);
  };

  const handleBack = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/profile/index' }).catch(() => {});
    });
  };

  const goHome = () => {
    Taro.switchTab({ url: '/pages/index/index' }).catch(() => {
      Taro.navigateBack().catch(() => {});
    });
  };

  return (
    <View className="ma-page">
      <View className="ma-content">
        {submitted ? (
          <View className="ma-success">
            <View className="ma-success__icon">
              <Text className="ma-success__check">✓</Text>
            </View>
            <Text className="ma-success__title">申请已提交</Text>
            <Text className="ma-success__desc">
              您的入驻申请已成功提交，我们将在 <Text className="ma-success__hl">1-3个工作日</Text> 内完成审核。
            </Text>
            <Text className="ma-success__sub">审核结果将通过站内消息通知您</Text>
            <View className="ma-success__btn" onClick={goHome}>
              <Text className="ma-success__btn-text">返回首页</Text>
            </View>
          </View>
        ) : (
          <View className="ma-form">
            {/* Banner */}
            <View className="ma-banner">
              <Text className="ma-banner__title">成为鸣团网团长</Text>
              <Text className="ma-banner__sub">
                入驻鸣团网，开启您的团购之旅。我们为您提供完善的供应链支持、物流配送和营销工具，让您的生意更简单。
              </Text>
            </View>

            {/* Store Name */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">🏪</Text>
                  <Text className="ma-field__label-text">店铺名称</Text>
                  <Text className="ma-field__required">*</Text>
                </View>
                <Input
                  className="ma-field__input"
                  placeholder="请输入店铺名称（2-20个字符）"
                  value={form.storeName}
                  maxlength={20}
                  onInput={(e) => updateForm('storeName', e.detail.value)}
                />
                <Text className="ma-field__hint">
                  店铺名称将展示在商品页面和搜索结果中
                </Text>
              </View>
            </View>

            {/* Contact Info */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">👤</Text>
                  <Text className="ma-field__label-text">联系人姓名</Text>
                  <Text className="ma-field__required">*</Text>
                </View>
                <Input
                  className="ma-field__input"
                  placeholder="请输入联系人姓名"
                  value={form.contactName}
                  onInput={(e) => updateForm('contactName', e.detail.value)}
                />
              </View>
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">📱</Text>
                  <Text className="ma-field__label-text">联系电话</Text>
                  <Text className="ma-field__required">*</Text>
                </View>
                <Input
                  className="ma-field__input"
                  placeholder="请输入手机号码"
                  type="number"
                  maxlength={11}
                  value={form.contactPhone}
                  onInput={(e) => {
                    const v = String(e.detail.value || '').replace(/\D/g, '').slice(0, 11);
                    updateForm('contactPhone', v);
                  }}
                />
              </View>
            </View>

            {/* Category */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">📍</Text>
                  <Text className="ma-field__label-text">经营品类</Text>
                  <Text className="ma-field__required">*</Text>
                </View>
                <View className="ma-cats">
                  {CATEGORIES.map((cat) => (
                    <View
                      key={cat}
                      className={`ma-cats__item ${form.category === cat ? 'ma-cats__item--active' : ''}`}
                      onClick={() => updateForm('category', cat)}
                    >
                      <Text
                        className={`ma-cats__text ${form.category === cat ? 'ma-cats__text--active' : ''}`}
                      >
                        {cat}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            {/* Description */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">📄</Text>
                  <Text className="ma-field__label-text">店铺介绍</Text>
                  <Text className="ma-field__required">*</Text>
                </View>
                <Textarea
                  className="ma-field__textarea"
                  placeholder="请简要介绍您的店铺特色和经营优势（10-200个字符）"
                  maxlength={200}
                  value={form.description}
                  onInput={(e) => updateForm('description', e.detail.value)}
                />
                <Text className="ma-field__hint ma-field__hint--right">
                  {form.description.length}/200
                </Text>
              </View>
            </View>

            {/* Address */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__icon">📍</Text>
                  <Text className="ma-field__label-text">经营地址</Text>
                </View>
                <Input
                  className="ma-field__input"
                  placeholder="请输入详细地址（选填）"
                  value={form.address}
                  onInput={(e) => updateForm('address', e.detail.value)}
                />
              </View>
            </View>

            {/* License */}
            <View className="ma-card">
              <View className="ma-field">
                <View className="ma-field__label">
                  <Text className="ma-field__label-text">营业执照</Text>
                </View>
                <View className="ma-upload">
                  <Text className="ma-upload__icon">⬆</Text>
                  <Text className="ma-upload__title">点击上传营业执照照片</Text>
                  <Text className="ma-upload__sub">支持 JPG、PNG 格式，最大 5MB</Text>
                </View>
              </View>
            </View>

            {/* Error */}
            {!!error && (
              <View className="ma-error">
                <Text className="ma-error__icon">⚠</Text>
                <Text className="ma-error__text">{error}</Text>
              </View>
            )}

            {/* Submit */}
            <View className="ma-submit-wrap">
              <View
                className={`ma-submit ${canSubmit && !submitting ? 'ma-submit--active' : 'ma-submit--disabled'}`}
                onClick={() => canSubmit && !submitting && handleSubmit()}
              >
                <Text className={`ma-submit__text ${canSubmit && !submitting ? 'ma-submit__text--active' : ''}`}>
                  {submitting ? '提交中...' : '提交申请'}
                </Text>
              </View>
              <Text className="ma-submit__agree">
                提交即表示您同意 <Text className="ma-submit__link">《鸣团网入驻协议》</Text>
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
