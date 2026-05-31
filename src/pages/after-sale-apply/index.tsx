import { useState } from 'react';
import { PICTURE_IMAGES } from '@/lib/picture-assets';
import { Button, Image, Input, ScrollView, Text, Textarea, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import './index.scss';

type AfterSaleType = '退款' | '退货退款' | '换货';

const TYPES: AfterSaleType[] = ['退款', '退货退款', '换货'];
const REFUND_REASONS = [
  '收到商品有质量问题',
  '商品与描述不符',
  '少件/漏发',
  '快递破损',
  '不喜欢/不想要',
  '其他原因'
];
const REFUND_AMOUNTS: Array<{ label: string; value: number }> = [
  { label: '全额退款', value: 128 },
  { label: '部分退款', value: 64 }
];

export default function AfterSaleApplyPage() {
  const [saleType, setSaleType] = useState<AfterSaleType | ''>('');
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [amount, setAmount] = useState(128);
  const [images, setImages] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = !!(saleType && reason && description);

  const goBack = () => {
    Taro.navigateBack().catch(() => Taro.switchTab({ url: '/pages/profile/index' }));
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const addImage = () => {
    if (images.length >= 6) return;
    Taro.chooseImage({
      count: 6 - images.length,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: res => {
        const paths = (res.tempFilePaths || []).map(String);
        setImages(prev => [...prev, ...paths].slice(0, 6));
      },
      fail: () => {
        // 失败兜底用 mock 图，确保 UI 演示
        setImages(prev => [...prev, PICTURE_IMAGES.salmon].slice(0, 6));
      }
    });
  };

  const handleSubmit = () => {
    if (!canSubmit) {
      setError('请填写完整的售后信息');
      return;
    }
    setSubmitting(true);
    setError('');
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 1500);
  };

  return (
    <View className='asa-page'>

      <ScrollView scrollY className='asa-scroll'>
        <View className='asa-body'>
          {submitted ? (
            <View className='asa-success'>
              <View className='asa-success__icon'>
                <Text>✓</Text>
              </View>
              <Text className='asa-success__title'>提交成功</Text>
              <Text className='asa-success__desc'>售后申请已提交，我们会尽快处理。</Text>
              <Button className='asa-success__btn' onClick={goBack}>
                返回
              </Button>
            </View>
          ) : (
            <View className='asa-form'>
              {/* 商品信息 */}
              <View className='asa-card'>
                <View className='asa-product'>
                  <View className='asa-product__thumb'>
                    <Image src={PICTURE_IMAGES.salmon} mode='aspectFill' className='asa-product__img' />
                  </View>
                  <View className='asa-product__main'>
                    <Text className='asa-product__name'>挪威三文鱼新鲜整条 约1.2kg</Text>
                    <View className='asa-product__meta'>
                      <Text className='asa-product__spec'>约1.2kg × 1</Text>
                      <Text className='asa-product__price'>¥128.00</Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* 售后类型 */}
              <View className='asa-card'>
                <Text className='asa-card__title'>售后类型</Text>
                <View className='asa-types'>
                  {TYPES.map(type => (
                    <View
                      key={type}
                      className={`asa-type ${saleType === type ? 'asa-type--active' : ''}`}
                      onClick={() => setSaleType(type)}
                    >
                      <Text>{type}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* 退款原因 */}
              <View className='asa-card'>
                <Text className='asa-card__title'>退款原因</Text>
                <View className='asa-reasons'>
                  {REFUND_REASONS.map(r => (
                    <View
                      key={r}
                      className={`asa-reason ${reason === r ? 'asa-reason--active' : ''}`}
                      onClick={() => {
                        setReason(r);
                        setCustomReason('');
                      }}
                    >
                      <Text>{r}</Text>
                    </View>
                  ))}
                </View>
                <Input
                  className='asa-input'
                  value={customReason}
                  placeholder='自定义原因（选填）'
                  onInput={e => {
                    const v = e.detail.value;
                    setCustomReason(v);
                    if (v) setReason(v);
                  }}
                />
              </View>

              {/* 退款金额 */}
              {(saleType === '退款' || saleType === '退货退款') && (
                <View className='asa-card'>
                  <Text className='asa-card__title'>退款金额</Text>
                  <View className='asa-amount'>
                    <Text className='asa-amount__symbol'>¥</Text>
                    <Input
                      className='asa-amount__input'
                      type='digit'
                      value={String(amount)}
                      onInput={e => {
                        const n = Number(e.detail.value || 0);
                        setAmount(Math.max(0, Number.isFinite(n) ? n : 0));
                      }}
                    />
                    <Text className='asa-amount__hint'>最多可退 ¥128.00</Text>
                  </View>
                  <View className='asa-amount__chips'>
                    {REFUND_AMOUNTS.map(ra => (
                      <View
                        key={ra.label}
                        className={`asa-reason ${amount === ra.value ? 'asa-reason--active' : ''}`}
                        onClick={() => setAmount(ra.value)}
                      >
                        <Text>
                          {ra.label} ¥{ra.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* 上传凭证 */}
              <View className='asa-card'>
                <View className='asa-card__title-row'>
                  <Text className='asa-card__title'>上传凭证</Text>
                  <Text className='asa-card__title-sub'>（最多6张）</Text>
                </View>
                <View className='asa-upload'>
                  {images.map((img, i) => (
                    <View key={`img-${i}`} className='asa-upload__item'>
                      <Image src={img} mode='aspectFill' className='asa-upload__img' />
                      <View className='asa-upload__remove' onClick={() => removeImage(i)}>
                        <Text>×</Text>
                      </View>
                    </View>
                  ))}
                  {images.length < 6 && (
                    <View className='asa-upload__add' onClick={addImage}>
                      <Text className='asa-upload__add-icon'>+</Text>
                      <Text className='asa-upload__add-label'>添加图片</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* 问题描述 */}
              <View className='asa-card'>
                <Text className='asa-card__title'>问题描述</Text>
                <Textarea
                  className='asa-textarea'
                  value={description}
                  maxlength={500}
                  placeholder='请详细描述售后原因，以便我们更快处理...'
                  onInput={e => setDescription(e.detail.value)}
                />
                <Text className='asa-textarea__count'>{description.length}/500</Text>
              </View>

              {!!error && (
                <View className='asa-error'>
                  <Text className='asa-error__icon'>!</Text>
                  <Text className='asa-error__text'>{error}</Text>
                </View>
              )}

              <View className='asa-submit-wrap'>
                <Button
                  className={`asa-submit ${(!canSubmit || submitting) ? 'asa-submit--disabled' : ''}`}
                  disabled={!canSubmit || submitting}
                  onClick={handleSubmit}
                >
                  {submitting ? '提交中...' : '提交申请'}
                </Button>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
