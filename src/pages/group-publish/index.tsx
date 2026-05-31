import { useEffect, useMemo, useRef, useState } from 'react';
import Taro, { useRouter } from '@tarojs/taro';
import { Button, Image, Input, ScrollView, Text, Textarea, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { requestHomeRefresh } from '@/lib/home-refresh';
import { readImageAsDataUrl } from '@/lib/image-upload';
import { getCurrentUser } from '@/lib/storage';
import { products as mockProducts, type MiniProduct } from '@/lib/mock';
import HelpSellSettings, { DEFAULT_HELP_SELL, type HelpSellForm } from '@/components/help-sell-settings';
import './index.scss';

type Mode = 'merchant' | 'buyer';

const CATEGORIES = ['生鲜', '食品', '服饰', '百货', '美妆', '家居', '其他'];
const GROUP_SIZE_PRESETS = [2, 3, 5, 10];
const VALID_HOURS_PRESETS = [6, 12, 24, 48, 72, 168];
const SHIPPING_OPTIONS: { key: 'pickup' | 'express' | 'city'; label: string; icon: string }[] = [
  { key: 'pickup', label: '自提', icon: '📍' },
  { key: 'express', label: '快递', icon: '📦' },
  { key: 'city', label: '同城', icon: '🛵' }
];
const RETURN_POLICIES: { key: 'seven' | 'none'; label: string }[] = [
  { key: 'seven', label: '七天无理由' },
  { key: 'none', label: '不支持退换' }
];
const AFTER_SALE_OWNERS: { key: 'leader' | 'platform'; label: string }[] = [
  { key: 'leader', label: '团长' },
  { key: 'platform', label: '平台' }
];
const BUY_TYPES: { key: BuyType; label: string; icon: string; desc: string }[] = [
  { key: 'normal', label: '普通团购', icon: '👥', desc: '到达成团人数即可发货' },
  { key: 'presale', label: '预售团购', icon: '⏰', desc: '集齐订单后统一发货' },
  { key: 'lottery', label: '抽奖团购', icon: '🎁', desc: '截止后随机抽取中奖者' }
];
const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=400&q=70',
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&q=70',
  'https://images.unsplash.com/photo-1507925921958-8a62f3d1a50d?w=400&q=70'
];

interface SkuGroup {
  id: string;
  name: string;
  values: string[];
}

interface SkuRow {
  specName: string;
  price: string;
  stock: string;
}

type BuyType = 'normal' | 'presale' | 'lottery';

interface MerchantForm {
  name: string;
  desc: string;
  category: string;
  coverImages: string[];
  detail: string;
  detailImages: string[];
  originalPrice: string;
  groupPrice: string;
  stock: string;
  skuEnabled: boolean;
  skuGroups: SkuGroup[];
  skuMatrix: SkuRow[];
  groupSize: number;
  groupSizeCustom: string;
  validHours: number;
  minPurchase: string;
  maxPurchase: string;
  startMode: 'now' | 'scheduled';
  startAt: string;
  shipping: 'pickup' | 'express' | 'city';
  freeShippingAt: string;
  returnPolicy: 'seven' | 'none';
  afterSaleOwner: 'leader' | 'platform';
  buyType: BuyType;
  autoClose: boolean;
  presaleEndDate: string;
  presaleShipDate: string;
  prizeCount: string;
  prizeDescription: string;
  drawTime: string;
}

interface BuyerForm {
  productId: string;
  groupSize: number;
  groupSizeCustom: string;
  validHours: number;
  inviteText: string;
}

const initialMerchant: MerchantForm = {
  name: '',
  desc: '',
  category: '',
  coverImages: [],
  detail: '',
  detailImages: [],
  originalPrice: '',
  groupPrice: '',
  stock: '',
  skuEnabled: false,
  skuGroups: [],
  skuMatrix: [],
  groupSize: 3,
  groupSizeCustom: '',
  validHours: 24,
  minPurchase: '1',
  maxPurchase: '',
  startMode: 'now',
  startAt: '',
  shipping: 'express',
  freeShippingAt: '',
  returnPolicy: 'seven',
  afterSaleOwner: 'leader',
  buyType: 'normal',
  autoClose: true,
  presaleEndDate: '',
  presaleShipDate: '',
  prizeCount: '1',
  prizeDescription: '',
  drawTime: ''
};

const initialBuyer: BuyerForm = {
  productId: '',
  groupSize: 3,
  groupSizeCustom: '',
  validHours: 24,
  inviteText: ''
};

function expandSku(groups: SkuGroup[]): SkuRow[] {
  if (!groups.length || groups.some((g) => !g.values.length)) return [];
  return groups
    .reduce<string[][]>((acc, g) => acc.flatMap((prev) => g.values.map((v) => [...prev, v])), [[]])
    .map((combo) => ({ specName: combo.join(' / '), price: '', stock: '' }));
}

export default function GroupPublishPage() {
  const router = useRouter();
  const initialMode: Mode = router.params.mode === 'buyer' ? 'buyer' : 'merchant';

  const user = getCurrentUser();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [merchantForm, setMerchantForm] = useState<MerchantForm>(initialMerchant);
  const [buyerForm, setBuyerForm] = useState<BuyerForm>(initialBuyer);
  const [helpSell, setHelpSell] = useState<HelpSellForm>(DEFAULT_HELP_SELL);

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [skuValueInputs, setSkuValueInputs] = useState<Record<string, string>>({});

  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<number | undefined>(undefined);
  const scrollResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const skuGroupIdRef = useRef(1);

  // 模式切换：保留各自表单 state，并触发回顶
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setScrollTarget(0);
    if (scrollResetRef.current) clearTimeout(scrollResetRef.current);
    scrollResetRef.current = setTimeout(() => setScrollTarget(undefined), 100);
  };

  useEffect(() => {
    return () => {
      if (scrollResetRef.current) clearTimeout(scrollResetRef.current);
    };
  }, []);

  const updateMerchant = <K extends keyof MerchantForm>(key: K, val: MerchantForm[K]) => {
    setMerchantForm((prev) => ({ ...prev, [key]: val }));
  };
  const updateBuyer = <K extends keyof BuyerForm>(key: K, val: BuyerForm[K]) => {
    setBuyerForm((prev) => ({ ...prev, [key]: val }));
  };

  const showError = (msg: string) => {
    setSubmitError(msg);
    setSubmitStatus('error');
    setTimeout(() => {
      setSubmitStatus((s) => (s === 'error' ? 'idle' : s));
      setSubmitError('');
    }, 2600);
  };

  // ── 图片上传通用 ──
  const chooseImages = async (max: number, current: string[]): Promise<string[]> => {
    if (current.length >= max) return current;
    try {
      const res = await Taro.chooseImage({
        count: max - current.length,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const next = await Promise.all(res.tempFilePaths.map(readImageAsDataUrl));
      return [...current, ...next].slice(0, max);
    } catch {
      const fb = PLACEHOLDER_IMAGES[current.length % PLACEHOLDER_IMAGES.length];
      return [...current, fb].slice(0, max);
    }
  };

  // ── SKU ──
  const addSkuGroup = () => {
    if (merchantForm.skuGroups.length >= 3) return;
    const id = `sg${skuGroupIdRef.current++}`;
    const next: SkuGroup[] = [...merchantForm.skuGroups, { id, name: '', values: [] }];
    updateMerchant('skuGroups', next);
    updateMerchant('skuMatrix', expandSku(next));
  };

  const removeSkuGroup = (id: string) => {
    const next = merchantForm.skuGroups.filter((g) => g.id !== id);
    updateMerchant('skuGroups', next);
    updateMerchant('skuMatrix', expandSku(next));
  };

  const renameSkuGroup = (id: string, name: string) => {
    const next = merchantForm.skuGroups.map((g) => (g.id === id ? { ...g, name } : g));
    updateMerchant('skuGroups', next);
  };

  const addSkuValue = (id: string) => {
    const v = (skuValueInputs[id] || '').trim();
    if (!v) return;
    const next = merchantForm.skuGroups.map((g) =>
      g.id === id && !g.values.includes(v) ? { ...g, values: [...g.values, v] } : g
    );
    updateMerchant('skuGroups', next);
    updateMerchant('skuMatrix', expandSku(next));
    setSkuValueInputs((p) => ({ ...p, [id]: '' }));
  };

  const removeSkuValue = (id: string, val: string) => {
    const next = merchantForm.skuGroups.map((g) =>
      g.id === id ? { ...g, values: g.values.filter((v) => v !== val) } : g
    );
    updateMerchant('skuGroups', next);
    updateMerchant('skuMatrix', expandSku(next));
  };

  const updateSkuRow = (idx: number, field: 'price' | 'stock', val: string) => {
    const next = merchantForm.skuMatrix.map((r, i) => (i === idx ? { ...r, [field]: val } : r));
    updateMerchant('skuMatrix', next);
  };

  // ── 校验 ──
  const validateMerchant = (): string | null => {
    const f = merchantForm;
    if (!f.name.trim()) return '请输入商品名称';
    if (f.name.trim().length > 40) return '商品名称不超过 40 字';
    if (f.desc.length > 60) return '一句话描述不超过 60 字';
    if (!f.category) return '请选择商品分类';
    if (!f.coverImages.length) return '请至少上传 1 张商品主图';
    if (f.detail.trim().length < 10) return '商品详情至少 10 字';
    if (f.detail.length > 500) return '商品详情不超过 500 字';
    const op = parseFloat(f.originalPrice);
    const gp = parseFloat(f.groupPrice);
    if (!Number.isFinite(op) || op <= 0) return '请输入正确的原价';
    if (!Number.isFinite(gp) || gp <= 0) return '请输入正确的团购价';
    if (gp >= op) return '团购价应低于原价';
    if (!f.skuEnabled) {
      const st = parseInt(f.stock, 10);
      if (!Number.isFinite(st) || st < 1) return '请填写默认库存';
    } else {
      if (!f.skuGroups.length || f.skuGroups.some((g) => !g.name.trim() || !g.values.length)) {
        return '请完整填写规格组（名称与至少 1 个值）';
      }
      if (!f.skuMatrix.length) return 'SKU 列表为空';
      const bad = f.skuMatrix.find(
        (r) => !Number.isFinite(parseFloat(r.price)) || parseFloat(r.price) <= 0 || parseInt(r.stock, 10) < 0
      );
      if (bad) return `SKU「${bad.specName}」价格/库存无效`;
    }
    const gs = f.groupSize === -1 ? parseInt(f.groupSizeCustom, 10) : f.groupSize;
    if (!Number.isFinite(gs) || gs < 2) return '成团人数至少 2 人';
    if (f.minPurchase && parseInt(f.minPurchase, 10) < 1) return '起购数量需 >= 1';
    if (f.maxPurchase && parseInt(f.maxPurchase, 10) < parseInt(f.minPurchase || '1', 10)) {
      return '限购数量需大于起购数量';
    }
    if (f.startMode === 'scheduled' && !f.startAt) return '请选择开售时间';
    if (f.buyType === 'presale') {
      if (!f.presaleEndDate.trim()) return '请填写预售截止日期';
      if (!f.presaleShipDate.trim()) return '请填写预计发货日期';
    }
    if (f.buyType === 'lottery') {
      const pc = parseInt(f.prizeCount || '0', 10);
      if (!Number.isFinite(pc) || pc < 1) return '中奖名额需 >= 1';
      if (!f.prizeDescription.trim()) return '请填写奖品描述';
      if (!f.drawTime.trim()) return '请填写开奖时间';
    }
    return null;
  };

  const validateBuyer = (): string | null => {
    const f = buyerForm;
    if (!f.productId) return '请选择拼单商品';
    const gs = f.groupSize === -1 ? parseInt(f.groupSizeCustom, 10) : f.groupSize;
    if (!Number.isFinite(gs) || gs < 2) return '成团人数至少 2 人';
    if (f.inviteText.length > 80) return '邀请文案不超过 80 字';
    return null;
  };

  // ── 提交 ──
  const handleSubmit = async () => {
    const err = mode === 'merchant' ? validateMerchant() : validateBuyer();
    if (err) {
      showError(err);
      return;
    }
    if (!user?.id) {
      showError('请先登录');
      setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600);
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'merchant') {
        const f = merchantForm;
        const gs = f.groupSize === -1 ? parseInt(f.groupSizeCustom, 10) : f.groupSize;
        const payload = {
          mode: 'merchant',
          name: f.name.trim(),
          desc: f.desc.trim(),
          category: f.category,
          coverImages: f.coverImages,
          detail: f.detail.trim(),
          detailImages: f.detailImages,
          originalPrice: parseFloat(f.originalPrice),
          groupPrice: parseFloat(f.groupPrice),
          stock: f.skuEnabled ? undefined : parseInt(f.stock, 10),
          skuEnabled: f.skuEnabled,
          skuGroups: f.skuEnabled ? f.skuGroups : [],
          skuMatrix: f.skuEnabled
            ? f.skuMatrix.map((r) => ({ specName: r.specName, price: parseFloat(r.price), stock: parseInt(r.stock, 10) }))
            : [],
          groupSize: gs,
          validHours: f.validHours,
          minPurchase: parseInt(f.minPurchase || '1', 10),
          maxPurchase: f.maxPurchase ? parseInt(f.maxPurchase, 10) : null,
          startMode: f.startMode,
          startAt: f.startAt || null,
          shipping: f.shipping,
          freeShippingAt: f.freeShippingAt ? parseFloat(f.freeShippingAt) : null,
          returnPolicy: f.returnPolicy,
          afterSaleOwner: f.afterSaleOwner,
          buyType: f.buyType,
          autoClose: f.autoClose,
          presaleEndDate: f.buyType === 'presale' ? f.presaleEndDate : null,
          presaleShipDate: f.buyType === 'presale' ? f.presaleShipDate : null,
          publisherUserId: user.id,
          publisherName: user.name || user.nickname || user.phone || '小程序用户',
          publisherAvatar: user.avatar || '',
          publisherIntro: user.intro || '',
          publisherPhone: user.phone || ''
        };
        const saved = await request<{ id?: string; productId?: string; success?: boolean; message?: string; data?: { id?: string } }>(
          '/api/group-buys',
          { method: 'POST', data: payload }
        );
        if (saved.success === false) throw new Error(saved.message || '保存失败');
        const id = saved.id || saved.data?.id;
        if (!id) throw new Error('保存成功但缺少团购ID');
        if (id && helpSell.enabled) {
          try {
            await request('/api/help-sell/configs', {
              method: 'POST',
              data: {
                groupBuyId: id,
                ownerUserId: user.id,
                commissionType: helpSell.commissionType,
                commissionAmount: parseFloat(helpSell.commissionAmount || '0') || 0,
                commissionRate: parseFloat(helpSell.commissionRate || '0') || 0,
                minPrice: parseFloat(helpSell.minPrice || '0') || 0,
                allowFreePrice: helpSell.commissionType === 'free_price',
                maxSellers: parseInt(helpSell.maxSellers || '0', 10) || 0
              }
            });
          } catch {}
        }
        if (id && f.buyType === 'lottery') {
          try {
            await request(`/api/group-buys/${encodeURIComponent(id)}/lottery`, {
              method: 'POST',
              data: {
                prizeCount: parseInt(f.prizeCount || '1', 10) || 1,
                prizeDescription: f.prizeDescription.trim(),
                drawTime: f.drawTime,
                drawMethod: 'random'
              }
            });
          } catch {}
        }
        setSubmitStatus('success');
        setTimeout(() => {
          setSubmitStatus('idle');
          requestHomeRefresh();
          void Taro.switchTab({ url: '/pages/index/index' });
        }, 2000);
      } else {
        const f = buyerForm;
        const gs = f.groupSize === -1 ? parseInt(f.groupSizeCustom, 10) : f.groupSize;
        const payload = {
          mode: 'buyer',
          productId: f.productId,
          groupSize: gs,
          validHours: f.validHours,
          inviteText: f.inviteText.trim(),
          initiatorUserId: user.id,
          initiatorName: user.name || user.nickname || user.phone || '小程序用户'
        };
        let id: string | undefined;
        try {
          const saved = await request<{ id?: string; success?: boolean; message?: string }>(
            '/api/group-orders',
            { method: 'POST', data: payload }
          );
          if (saved.success === false) throw new Error(saved.message || '保存失败');
          id = saved.id;
        } catch {
          id = `go_${Date.now()}`;
          Taro.setStorageSync(`mock:group-order:${id}`, payload);
        }
        setSubmitStatus('success');
        setTimeout(() => {
          setSubmitStatus('idle');
          if (id) {
            void Taro.redirectTo({ url: `/pages/group-detail/index?id=${id}` });
          } else {
            void Taro.switchTab({ url: '/pages/group/index' });
          }
        }, 2000);
      }
    } catch (e) {
      showError(e instanceof Error ? e.message : '提交失败，请稍后再试');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedProduct: MiniProduct | undefined = useMemo(
    () => mockProducts.find((p) => p.id === buyerForm.productId),
    [buyerForm.productId]
  );

  return (
    <View className='gp-page'>
      {/* Mode Tabs */}
      <View className='gp-mode-tabs'>
        <View
          className={`gp-mode-tab${mode === 'merchant' ? ' is-active' : ''}`}
          onClick={() => switchMode('merchant')}
        >
          <Text className='gp-mode-tab__icon'>🏪</Text>
          <Text className='gp-mode-tab__text'>商家上架</Text>
        </View>
        <View
          className={`gp-mode-tab${mode === 'buyer' ? ' is-active' : ''}`}
          onClick={() => switchMode('buyer')}
        >
          <Text className='gp-mode-tab__icon'>👥</Text>
          <Text className='gp-mode-tab__text'>用户拼单</Text>
        </View>
      </View>

      <ScrollView
        className='gp-scroll'
        scrollY
        scrollTop={scrollTarget}
        showScrollbar={false}
      >
        <View className='gp-content'>
          {mode === 'merchant' ? (
            <MerchantSections
              form={merchantForm}
              update={updateMerchant}
              onChooseCover={async () => updateMerchant('coverImages', await chooseImages(9, merchantForm.coverImages))}
              onChooseDetail={async () => updateMerchant('detailImages', await chooseImages(20, merchantForm.detailImages))}
              onRemoveCover={(idx) => updateMerchant('coverImages', merchantForm.coverImages.filter((_, i) => i !== idx))}
              onRemoveDetail={(idx) => updateMerchant('detailImages', merchantForm.detailImages.filter((_, i) => i !== idx))}
              showCategoryPicker={showCategoryPicker}
              setShowCategoryPicker={setShowCategoryPicker}
              skuValueInputs={skuValueInputs}
              setSkuValueInputs={setSkuValueInputs}
              addSkuGroup={addSkuGroup}
              removeSkuGroup={removeSkuGroup}
              renameSkuGroup={renameSkuGroup}
              addSkuValue={addSkuValue}
              removeSkuValue={removeSkuValue}
              updateSkuRow={updateSkuRow}
            />
          ) : (
            <BuyerSections
              form={buyerForm}
              update={updateBuyer}
              selectedProduct={selectedProduct}
              showProductPicker={showProductPicker}
              setShowProductPicker={setShowProductPicker}
            />
          )}

          {mode === 'merchant' && (
            <View className='gp-card'>
              <View className='gp-section-head'>
                <View className='gp-section-icon gp-section-icon--brand'><Text>🤝</Text></View>
                <Text className='gp-section-title'>帮卖设置（选填）</Text>
              </View>
              <HelpSellSettings value={helpSell} onChange={setHelpSell} />
            </View>
          )}

          <View className='gp-bottom-spacer' />
        </View>
      </ScrollView>

      {/* Submit Bar */}
      <View className='gp-submit-bar'>
        <Button
          className='gp-submit'
          loading={isSubmitting}
          disabled={isSubmitting}
          onClick={handleSubmit}
        >
          {isSubmitting ? '提交中…' : mode === 'merchant' ? '发布团购商品' : '发起拼单'}
        </Button>
      </View>

      {/* Success Mask */}
      {submitStatus === 'success' && (
        <View className='gp-success-mask' catchMove>
          <View className='gp-success-card'>
            <View className='gp-success-icon'><Text className='gp-success-icon-text'>✓</Text></View>
            <Text className='gp-success-title'>{mode === 'merchant' ? '上架成功！' : '发起成功！'}</Text>
            <Text className='gp-success-desc'>即将跳转详情页</Text>
          </View>
        </View>
      )}

      {/* Error Toast */}
      {submitStatus === 'error' && (
        <View className='gp-error-toast'>
          <Text className='gp-error-toast-icon'>⚠</Text>
          <Text className='gp-error-toast-text'>{submitError || '请完善必填信息'}</Text>
          <View
            className='gp-error-toast-close'
            onClick={() => {
              setSubmitStatus('idle');
              setSubmitError('');
            }}
          >
            <Text className='gp-error-toast-close-x'>×</Text>
          </View>
        </View>
      )}
    </View>
  );
}

// ─────────────────────── Merchant Sections ───────────────────────

interface MerchantSectionsProps {
  form: MerchantForm;
  update: <K extends keyof MerchantForm>(key: K, val: MerchantForm[K]) => void;
  onChooseCover: () => void;
  onChooseDetail: () => void;
  onRemoveCover: (idx: number) => void;
  onRemoveDetail: (idx: number) => void;
  showCategoryPicker: boolean;
  setShowCategoryPicker: (v: boolean) => void;
  skuValueInputs: Record<string, string>;
  setSkuValueInputs: (updater: (p: Record<string, string>) => Record<string, string>) => void;
  addSkuGroup: () => void;
  removeSkuGroup: (id: string) => void;
  renameSkuGroup: (id: string, name: string) => void;
  addSkuValue: (id: string) => void;
  removeSkuValue: (id: string, val: string) => void;
  updateSkuRow: (idx: number, field: 'price' | 'stock', val: string) => void;
}

function MerchantSections(props: MerchantSectionsProps) {
  const {
    form, update, onChooseCover, onChooseDetail, onRemoveCover, onRemoveDetail,
    showCategoryPicker, setShowCategoryPicker, skuValueInputs, setSkuValueInputs,
    addSkuGroup, removeSkuGroup, renameSkuGroup, addSkuValue, removeSkuValue, updateSkuRow
  } = props;

  return (
    <>
      {/* S1 基础信息 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--violet'><Text>📝</Text></View>
          <Text className='gp-section-title'>基础信息</Text>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>商品名称<Text className='gp-field__star'>*</Text></Text>
          <Input
            className='gp-input'
            value={form.name}
            maxlength={40}
            placeholder='例如：丹东99草莓 1盒装'
            placeholderClass='gp-placeholder'
            onInput={(e) => update('name', e.detail.value)}
          />
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>一句话描述</Text>
          <Input
            className='gp-input'
            value={form.desc}
            maxlength={60}
            placeholder='例如：当日采摘 顺丰冷链 坏果包赔'
            placeholderClass='gp-placeholder'
            onInput={(e) => update('desc', e.detail.value)}
          />
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>商品分类<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-picker-trigger' onClick={() => setShowCategoryPicker(!showCategoryPicker)}>
            <Text className={form.category ? 'gp-picker-trigger__val' : 'gp-picker-trigger__placeholder'}>
              {form.category || '请选择分类'}
            </Text>
            <Text className='gp-picker-trigger__chevron'>{showCategoryPicker ? '▲' : '▼'}</Text>
          </View>
          {showCategoryPicker && (
            <View className='gp-chip-grid'>
              {CATEGORIES.map((c) => (
                <View
                  key={c}
                  className={`gp-chip${form.category === c ? ' is-active' : ''}`}
                  onClick={() => {
                    update('category', c);
                    setShowCategoryPicker(false);
                  }}
                >
                  <Text>{c}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View className='gp-field'>
          <View className='gp-field__head-row'>
            <Text className='gp-field__label'>商品主图<Text className='gp-field__star'>*</Text></Text>
            <Text className='gp-field__hint'>{form.coverImages.length}/9 · 第一张为封面</Text>
          </View>
          <View className='gp-img-grid'>
            {form.coverImages.map((img, idx) => (
              <View className='gp-img-cell' key={`${img}-${idx}`}>
                <Image className='gp-img-cell__photo' src={img} mode='aspectFill' />
                {idx === 0 && <View className='gp-img-cell__cover-tag'><Text>封面</Text></View>}
                <View className='gp-img-cell__remove' onClick={() => onRemoveCover(idx)}>
                  <Text>×</Text>
                </View>
              </View>
            ))}
            {form.coverImages.length < 9 && (
              <View className='gp-img-add' onClick={onChooseCover}>
                <Text className='gp-img-add__plus'>+</Text>
                <Text className='gp-img-add__text'>上传图片</Text>
              </View>
            )}
          </View>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>商品详情<Text className='gp-field__star'>*</Text></Text>
          <Textarea
            className='gp-textarea'
            value={form.detail}
            maxlength={500}
            placeholder='详细描述商品规格、产地、卖点、注意事项等…'
            placeholderClass='gp-placeholder'
            onInput={(e) => update('detail', e.detail.value)}
            autoHeight={false}
          />
          <Text className='gp-field__hint gp-field__hint--right'>{form.detail.length}/500</Text>
        </View>

        <View className='gp-field'>
          <View className='gp-field__head-row'>
            <Text className='gp-field__label'>详情图片</Text>
            <Text className='gp-field__hint'>{form.detailImages.length}/20</Text>
          </View>
          <View className='gp-img-grid'>
            {form.detailImages.map((img, idx) => (
              <View className='gp-img-cell' key={`${img}-${idx}`}>
                <Image className='gp-img-cell__photo' src={img} mode='aspectFill' />
                <View className='gp-img-cell__remove' onClick={() => onRemoveDetail(idx)}>
                  <Text>×</Text>
                </View>
              </View>
            ))}
            {form.detailImages.length < 20 && (
              <View className='gp-img-add' onClick={onChooseDetail}>
                <Text className='gp-img-add__plus'>+</Text>
                <Text className='gp-img-add__text'>上传图片</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* S2 价格与库存 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--emerald'><Text>💰</Text></View>
          <Text className='gp-section-title'>价格与库存</Text>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>原价（元）<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-amount-row'>
            <Text className='gp-amount-row__yuan'>¥</Text>
            <Input
              className='gp-amount-row__input'
              type='digit'
              value={form.originalPrice}
              placeholder='0.00'
              placeholderClass='gp-placeholder--lg'
              onInput={(e) => update('originalPrice', e.detail.value)}
            />
          </View>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>团购价（元）<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-amount-row gp-amount-row--brand'>
            <Text className='gp-amount-row__yuan'>¥</Text>
            <Input
              className='gp-amount-row__input'
              type='digit'
              value={form.groupPrice}
              placeholder='0.00'
              placeholderClass='gp-placeholder--lg'
              onInput={(e) => update('groupPrice', e.detail.value)}
            />
          </View>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>默认库存{!form.skuEnabled && <Text className='gp-field__star'>*</Text>}</Text>
          <Input
            className={`gp-input${form.skuEnabled ? ' gp-input--disabled' : ''}`}
            type='number'
            value={form.skuEnabled ? '按 SKU 设置' : form.stock}
            disabled={form.skuEnabled}
            placeholder='请输入库存数量'
            placeholderClass='gp-placeholder'
            onInput={(e) => update('stock', e.detail.value)}
          />
        </View>
      </View>

      {/* S3 商品规格 SKU */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--blue'><Text>🎛</Text></View>
          <Text className='gp-section-title'>商品规格 SKU</Text>
          <View className='gp-section-head__right'>
            <View
              className={`gp-toggle${form.skuEnabled ? ' is-on' : ''}`}
              onClick={() => {
                const next = !form.skuEnabled;
                update('skuEnabled', next);
                if (!next) {
                  update('skuGroups', []);
                  update('skuMatrix', []);
                }
              }}
            >
              <View className='gp-toggle__dot' />
            </View>
          </View>
        </View>
        <Text className='gp-section-hint'>启用后可设置颜色/尺寸等多规格，每个 SKU 独立价格与库存</Text>

        {form.skuEnabled && (
          <>
            {form.skuGroups.map((g) => (
              <View className='gp-sku-group' key={g.id}>
                <View className='gp-sku-group__head'>
                  <Input
                    className='gp-sku-group__name'
                    value={g.name}
                    placeholder='规格名（如：颜色）'
                    placeholderClass='gp-placeholder'
                    onInput={(e) => renameSkuGroup(g.id, e.detail.value)}
                  />
                  <View className='gp-sku-group__remove' onClick={() => removeSkuGroup(g.id)}>
                    <Text>×</Text>
                  </View>
                </View>
                <View className='gp-sku-values'>
                  {g.values.map((v) => (
                    <View className='gp-sku-value' key={v}>
                      <Text>{v}</Text>
                      <View className='gp-sku-value__x' onClick={() => removeSkuValue(g.id, v)}>
                        <Text>×</Text>
                      </View>
                    </View>
                  ))}
                  <Input
                    className='gp-sku-value-input'
                    value={skuValueInputs[g.id] || ''}
                    placeholder='+ 新增值'
                    placeholderClass='gp-placeholder'
                    onInput={(e) => setSkuValueInputs((p) => ({ ...p, [g.id]: e.detail.value }))}
                    onConfirm={() => addSkuValue(g.id)}
                  />
                  <View className='gp-sku-value-add' onClick={() => addSkuValue(g.id)}>
                    <Text>+</Text>
                  </View>
                </View>
              </View>
            ))}

            {form.skuGroups.length < 3 && (
              <View className='gp-sku-add-group' onClick={addSkuGroup}>
                <Text className='gp-sku-add-group__plus'>+</Text>
                <Text className='gp-sku-add-group__text'>添加规格组</Text>
              </View>
            )}

            {form.skuMatrix.length > 0 && (
              <View className='gp-sku-matrix'>
                <View className='gp-sku-matrix__head'>
                  <Text className='gp-sku-matrix__col gp-sku-matrix__col--name'>规格</Text>
                  <Text className='gp-sku-matrix__col gp-sku-matrix__col--price'>价格</Text>
                  <Text className='gp-sku-matrix__col gp-sku-matrix__col--stock'>库存</Text>
                </View>
                {form.skuMatrix.map((row, idx) => (
                  <View className='gp-sku-matrix__row' key={`${row.specName}-${idx}`}>
                    <Text className='gp-sku-matrix__name'>{row.specName}</Text>
                    <Input
                      className='gp-sku-matrix__input'
                      type='digit'
                      value={row.price}
                      placeholder='0.00'
                      placeholderClass='gp-placeholder'
                      onInput={(e) => updateSkuRow(idx, 'price', e.detail.value)}
                    />
                    <Input
                      className='gp-sku-matrix__input'
                      type='number'
                      value={row.stock}
                      placeholder='0'
                      placeholderClass='gp-placeholder'
                      onInput={(e) => updateSkuRow(idx, 'stock', e.detail.value)}
                    />
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </View>

      {/* S3.5 团购类型 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--brand'><Text>🎯</Text></View>
          <Text className='gp-section-title'>团购类型</Text>
        </View>
        <View className='gp-chip-row'>
          {BUY_TYPES.map((t) => (
            <View
              key={t.key}
              className={`gp-chip gp-chip--with-icon${form.buyType === t.key ? ' is-active' : ''}`}
              onClick={() => update('buyType', t.key)}
            >
              <Text className='gp-chip__icon'>{t.icon}</Text>
              <Text>{t.label}</Text>
            </View>
          ))}
        </View>
        <Text className='gp-section-hint gp-section-hint--buy-type'>
          {BUY_TYPES.find((t) => t.key === form.buyType)?.desc || ''}
        </Text>

        {form.buyType === 'presale' && (
          <>
            <View className='gp-field'>
              <Text className='gp-field__label'>预售截止日期<Text className='gp-field__star'>*</Text></Text>
              <Input
                className='gp-input'
                value={form.presaleEndDate}
                placeholder='YYYY-MM-DD'
                placeholderClass='gp-placeholder'
                onInput={(e) => update('presaleEndDate', e.detail.value)}
              />
            </View>
            <View className='gp-field'>
              <Text className='gp-field__label'>预计发货日期<Text className='gp-field__star'>*</Text></Text>
              <Input
                className='gp-input'
                value={form.presaleShipDate}
                placeholder='YYYY-MM-DD'
                placeholderClass='gp-placeholder'
                onInput={(e) => update('presaleShipDate', e.detail.value)}
              />
            </View>
          </>
        )}

        {form.buyType === 'lottery' && (
          <>
            <View className='gp-field'>
              <Text className='gp-field__label'>中奖名额<Text className='gp-field__star'>*</Text></Text>
              <Input
                className='gp-input'
                type='number'
                value={form.prizeCount}
                placeholder='例如：3'
                placeholderClass='gp-placeholder'
                onInput={(e) => update('prizeCount', e.detail.value)}
              />
            </View>
            <View className='gp-field'>
              <Text className='gp-field__label'>奖品描述<Text className='gp-field__star'>*</Text></Text>
              <Textarea
                className='gp-textarea gp-textarea--sm'
                value={form.prizeDescription}
                maxlength={120}
                placeholder='例如：中奖者免单'
                placeholderClass='gp-placeholder'
                onInput={(e) => update('prizeDescription', e.detail.value)}
                autoHeight={false}
              />
            </View>
            <View className='gp-field'>
              <Text className='gp-field__label'>开奖时间<Text className='gp-field__star'>*</Text></Text>
              <Input
                className='gp-input'
                value={form.drawTime}
                placeholder='YYYY-MM-DD HH:mm'
                placeholderClass='gp-placeholder'
                onInput={(e) => update('drawTime', e.detail.value)}
              />
            </View>
          </>
        )}

        <View className='gp-field'>
          <View className='gp-field__head-row'>
            <Text className='gp-field__label'>自动截团</Text>
            <View
              className={`gp-toggle${form.autoClose ? ' is-on' : ''}`}
              onClick={() => update('autoClose', !form.autoClose)}
            >
              <View className='gp-toggle__dot' />
            </View>
          </View>
          <Text className='gp-section-hint'>到期后自动关闭拼团（关闭后可手动截团）</Text>
        </View>
      </View>

      {/* S4 拼团规则 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--brand'><Text>👥</Text></View>
          <Text className='gp-section-title'>拼团规则</Text>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>成团人数<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {GROUP_SIZE_PRESETS.map((n) => (
              <View
                key={n}
                className={`gp-chip${form.groupSize === n ? ' is-active' : ''}`}
                onClick={() => update('groupSize', n)}
              >
                <Text>{n} 人团</Text>
              </View>
            ))}
            <View
              className={`gp-chip${form.groupSize === -1 ? ' is-active' : ''}`}
              onClick={() => update('groupSize', -1)}
            >
              <Text>自定义</Text>
            </View>
          </View>
          {form.groupSize === -1 && (
            <Input
              className='gp-input gp-input--mt'
              type='number'
              value={form.groupSizeCustom}
              placeholder='请输入人数（>=2）'
              placeholderClass='gp-placeholder'
              onInput={(e) => update('groupSizeCustom', e.detail.value)}
            />
          )}
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>拼团有效期<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {VALID_HOURS_PRESETS.map((h) => (
              <View
                key={h}
                className={`gp-chip${form.validHours === h ? ' is-active' : ''}`}
                onClick={() => update('validHours', h)}
              >
                <Text>{h < 24 ? `${h} 小时` : `${h / 24} 天`}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className='gp-field-row'>
          <View className='gp-field-half'>
            <Text className='gp-field__label'>起购数量</Text>
            <Input
              className='gp-input'
              type='number'
              value={form.minPurchase}
              placeholder='1'
              placeholderClass='gp-placeholder'
              onInput={(e) => update('minPurchase', e.detail.value)}
            />
          </View>
          <View className='gp-field-half'>
            <Text className='gp-field__label'>限购数量</Text>
            <Input
              className='gp-input'
              type='number'
              value={form.maxPurchase}
              placeholder='不限'
              placeholderClass='gp-placeholder'
              onInput={(e) => update('maxPurchase', e.detail.value)}
            />
          </View>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>开售时间<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            <View
              className={`gp-chip${form.startMode === 'now' ? ' is-active' : ''}`}
              onClick={() => update('startMode', 'now')}
            >
              <Text>立即开售</Text>
            </View>
            <View
              className={`gp-chip${form.startMode === 'scheduled' ? ' is-active' : ''}`}
              onClick={() => update('startMode', 'scheduled')}
            >
              <Text>定时开售</Text>
            </View>
          </View>
          {form.startMode === 'scheduled' && (
            <Input
              className='gp-input gp-input--mt'
              value={form.startAt}
              placeholder='YYYY-MM-DD HH:mm'
              placeholderClass='gp-placeholder'
              onInput={(e) => update('startAt', e.detail.value)}
            />
          )}
        </View>
      </View>

      {/* S5 物流售后 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--amber'><Text>🚚</Text></View>
          <Text className='gp-section-title'>物流与售后</Text>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>配送方式<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {SHIPPING_OPTIONS.map((s) => (
              <View
                key={s.key}
                className={`gp-chip gp-chip--with-icon${form.shipping === s.key ? ' is-active' : ''}`}
                onClick={() => update('shipping', s.key)}
              >
                <Text className='gp-chip__icon'>{s.icon}</Text>
                <Text>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {form.shipping !== 'pickup' && (
          <View className='gp-field'>
            <Text className='gp-field__label'>起送价（元）</Text>
            <View className='gp-amount-row'>
              <Text className='gp-amount-row__yuan'>¥</Text>
              <Input
                className='gp-amount-row__input'
                type='digit'
                value={form.freeShippingAt}
                placeholder='0.00 表示无门槛'
                placeholderClass='gp-placeholder--lg'
                onInput={(e) => update('freeShippingAt', e.detail.value)}
              />
            </View>
          </View>
        )}

        <View className='gp-field'>
          <Text className='gp-field__label'>退换货政策<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {RETURN_POLICIES.map((r) => (
              <View
                key={r.key}
                className={`gp-chip${form.returnPolicy === r.key ? ' is-active' : ''}`}
                onClick={() => update('returnPolicy', r.key)}
              >
                <Text>{r.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>售后责任方<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {AFTER_SALE_OWNERS.map((o) => (
              <View
                key={o.key}
                className={`gp-chip${form.afterSaleOwner === o.key ? ' is-active' : ''}`}
                onClick={() => update('afterSaleOwner', o.key)}
              >
                <Text>{o.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </>
  );
}

// ─────────────────────── Buyer Sections ───────────────────────

interface BuyerSectionsProps {
  form: BuyerForm;
  update: <K extends keyof BuyerForm>(key: K, val: BuyerForm[K]) => void;
  selectedProduct: MiniProduct | undefined;
  showProductPicker: boolean;
  setShowProductPicker: (v: boolean) => void;
}

function BuyerSections(props: BuyerSectionsProps) {
  const { form, update, selectedProduct, showProductPicker, setShowProductPicker } = props;

  return (
    <>
      {/* B1 选择商品 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--violet'><Text>🛒</Text></View>
          <Text className='gp-section-title'>选择拼单商品</Text>
        </View>

        {selectedProduct ? (
          <View className='gp-product-selected'>
            <View className='gp-product-selected__placeholder'>
              <Text>{selectedProduct.imageLabel}</Text>
            </View>
            <View className='gp-product-selected__info'>
              <Text className='gp-product-selected__name'>{selectedProduct.name}</Text>
              <Text className='gp-product-selected__merchant'>{selectedProduct.merchant}</Text>
              <View className='gp-product-selected__price-row'>
                <Text className='gp-product-selected__price'>¥{selectedProduct.price.toFixed(2)}</Text>
                <Text className='gp-product-selected__original'>¥{selectedProduct.originalPrice.toFixed(2)}</Text>
              </View>
            </View>
            <View className='gp-product-selected__change' onClick={() => setShowProductPicker(true)}>
              <Text>更换</Text>
            </View>
          </View>
        ) : (
          <View className='gp-product-empty' onClick={() => setShowProductPicker(true)}>
            <Text className='gp-product-empty__icon'>+</Text>
            <Text className='gp-product-empty__text'>从商品库选择 1 件商品</Text>
          </View>
        )}
      </View>

      {/* B2 拼团规则 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--brand'><Text>👥</Text></View>
          <Text className='gp-section-title'>拼团规则</Text>
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>成团人数<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {GROUP_SIZE_PRESETS.map((n) => (
              <View
                key={n}
                className={`gp-chip${form.groupSize === n ? ' is-active' : ''}`}
                onClick={() => update('groupSize', n)}
              >
                <Text>{n} 人团</Text>
              </View>
            ))}
            <View
              className={`gp-chip${form.groupSize === -1 ? ' is-active' : ''}`}
              onClick={() => update('groupSize', -1)}
            >
              <Text>自定义</Text>
            </View>
          </View>
          {form.groupSize === -1 && (
            <Input
              className='gp-input gp-input--mt'
              type='number'
              value={form.groupSizeCustom}
              placeholder='请输入人数（>=2）'
              placeholderClass='gp-placeholder'
              onInput={(e) => update('groupSizeCustom', e.detail.value)}
            />
          )}
        </View>

        <View className='gp-field'>
          <Text className='gp-field__label'>拼团有效期<Text className='gp-field__star'>*</Text></Text>
          <View className='gp-chip-row'>
            {VALID_HOURS_PRESETS.map((h) => (
              <View
                key={h}
                className={`gp-chip${form.validHours === h ? ' is-active' : ''}`}
                onClick={() => update('validHours', h)}
              >
                <Text>{h < 24 ? `${h} 小时` : `${h / 24} 天`}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* B3 邀请文案 */}
      <View className='gp-card'>
        <View className='gp-section-head'>
          <View className='gp-section-icon gp-section-icon--emerald'><Text>💬</Text></View>
          <Text className='gp-section-title'>邀请文案（选填）</Text>
        </View>
        <Textarea
          className='gp-textarea gp-textarea--sm'
          value={form.inviteText}
          maxlength={80}
          placeholder='给好友们的一句话邀请，让 ta 更愿意参团～'
          placeholderClass='gp-placeholder'
          onInput={(e) => update('inviteText', e.detail.value)}
          autoHeight={false}
        />
        <Text className='gp-field__hint gp-field__hint--right'>{form.inviteText.length}/80</Text>
      </View>

      {/* 商品选择弹层 */}
      {showProductPicker && (
        <View className='gp-product-picker-mask' onClick={() => setShowProductPicker(false)}>
          <View className='gp-product-picker' catchMove onClick={(e) => e.stopPropagation?.()}>
            <View className='gp-product-picker__head'>
              <Text className='gp-product-picker__title'>选择商品</Text>
              <View className='gp-product-picker__close' onClick={() => setShowProductPicker(false)}>
                <Text>×</Text>
              </View>
            </View>
            <ScrollView scrollY className='gp-product-picker__scroll'>
              {mockProducts.map((p) => (
                <View
                  className={`gp-product-item${form.productId === p.id ? ' is-active' : ''}`}
                  key={p.id}
                  onClick={() => {
                    update('productId', p.id);
                    setShowProductPicker(false);
                  }}
                >
                  <View className='gp-product-item__placeholder'>
                    <Text>{p.imageLabel}</Text>
                  </View>
                  <View className='gp-product-item__info'>
                    <Text className='gp-product-item__name'>{p.name}</Text>
                    <Text className='gp-product-item__merchant'>{p.merchant}</Text>
                    <View className='gp-product-item__price-row'>
                      <Text className='gp-product-item__price'>¥{p.price.toFixed(2)}</Text>
                      <Text className='gp-product-item__original'>¥{p.originalPrice.toFixed(2)}</Text>
                    </View>
                  </View>
                  {form.productId === p.id && (
                    <View className='gp-product-item__check'><Text>✓</Text></View>
                  )}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      )}
    </>
  );
}
