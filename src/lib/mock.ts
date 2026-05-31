import { PICTURE_IMAGES } from './picture-assets';

export type MiniProduct = {
  id: string;
  groupBuyId?: string;
  name: string;
  desc: string;
  category: string;
  price: number;
  originalPrice: number;
  merchant: string;
  merchantId?: string;
  merchantAvatar?: string;
  merchantIntro?: string;
  followerCount?: number;
  viewerCount?: number | string;
  groupCurrentSize?: number;
  followerAvatars?: string[] | string;
  followerNames?: string[] | string;
  tag: string;
  imageLabel: string;
  image?: string;
  images?: string[];
};

export type MiniOrder = {
  id: string;
  status: string;
  productName: string;
  merchant: string;
  price: number;
  quantity: number;
  date: string;
  imageLabel: string;
};

export type MiniMessage = {
  id: string;
  type: string;
  title: string;
  content: string;
  time: string;
  unread: boolean;
};

export type MiniTask = {
  id: string;
  userId?: string;
  title: string;
  desc: string;
  amount: number;
  category: string;
  status: string;
  publisher: string;
  publisherAvatar?: string;
  contactName?: string;
  contactPhone?: string;
  createdAt?: string;
  images?: string[];
  shareRules?: { role: string; percentage: number; recruitCount?: number; icon?: string }[];
};

export const products: MiniProduct[] = [
  { id: 'p1', name: '丹东99草莓 1盒装 约300g', desc: '当日采摘，顺丰冷链，坏果包赔', category: '生鲜', price: 29.9, originalPrice: 59.9, merchant: '阳光果园·精选直达', tag: '今日热卖529件', imageLabel: '草莓', image: PICTURE_IMAGES.strawberry, images: [PICTURE_IMAGES.strawberry] },
  { id: 'p2', name: '智利进口车厘子 JJ级 2斤装', desc: '果径30-32mm，甜度18+', category: '生鲜', price: 89.9, originalPrice: 159.9, merchant: '海鲜码头·产地直供', tag: '爆款返场', imageLabel: '车厘子', image: PICTURE_IMAGES.cherries, images: [PICTURE_IMAGES.cherries] },
  { id: 'p3', name: '手工欧包 全麦酸种面包', desc: '天然酸种发酵36小时，无添加蔗糖', category: '食品', price: 19.9, originalPrice: 39.9, merchant: '妈妈的味道·手工烘焙', tag: '复购率98%', imageLabel: '欧包', image: PICTURE_IMAGES.bread, images: [PICTURE_IMAGES.bread] },
  { id: 'p4', name: '挪威三文鱼原切刺身级', desc: '冷链直达，适合刺身和煎烤', category: '生鲜', price: 128, originalPrice: 238, merchant: '海鲜码头·产地直供', tag: '产地直供', imageLabel: '三文鱼', image: PICTURE_IMAGES.salmon, images: [PICTURE_IMAGES.salmon] },
  { id: 'p5', name: '日本宇治抹茶粉 100g', desc: '石磨研磨，茶饮烘焙两用', category: '食品', price: 45.9, originalPrice: 89, merchant: '进口食品专营店', tag: '全球精选', imageLabel: '抹茶', image: PICTURE_IMAGES.matcha, images: [PICTURE_IMAGES.matcha] },
  { id: 'p6', name: '新疆阿克苏冰糖心苹果 5斤装', desc: '产地直发，脆甜多汁', category: '生鲜', price: 34.9, originalPrice: 68, merchant: '优选生鲜配送站', tag: '当季好物', imageLabel: '苹果', image: PICTURE_IMAGES.apples, images: [PICTURE_IMAGES.apples] }
];

export const orders: MiniOrder[] = [
  { id: 'o1', status: '待付款', productName: products[0].name, merchant: products[0].merchant, price: 59.8, quantity: 2, date: '今天 09:35', imageLabel: '草莓' },
  { id: 'o2', status: '待发货', productName: products[2].name, merchant: products[2].merchant, price: 19.9, quantity: 1, date: '昨天 18:20', imageLabel: '欧包' },
  { id: 'o3', status: '已完成', productName: products[5].name, merchant: products[5].merchant, price: 34.9, quantity: 1, date: '5月12日', imageLabel: '苹果' },
  { id: 'o4', status: '售后中', productName: products[1].name, merchant: products[1].merchant, price: 89.9, quantity: 1, date: '5月10日', imageLabel: '车厘子' }
];

export const tasks: MiniTask[] = [];

export const messages: MiniMessage[] = [];

export const addresses = [
  { id: 'a1', name: '王小明', phone: '18888888888', detail: '海南省三亚市吉阳区迎宾路88号', isDefault: true },
  { id: 'a2', name: '李女士', phone: '16666666666', detail: '广东省深圳市南山区科技园1号', isDefault: false }
];

export const paymentMethods = [
  { id: 'wechat', name: '微信支付', desc: '推荐使用，安全快捷' },
  { id: 'balance', name: '余额支付', desc: '使用钱包可用余额支付' },
  { id: 'offline', name: '线下转账', desc: '适用于大额任务托管' }
];

export const adminStats = [
  { label: '今日订单', value: '128', desc: '较昨日 +12%' },
  { label: '今日收入', value: '¥8,230', desc: '服务费收入' },
  { label: '总用户', value: '12,540', desc: '新增 86 人' },
  { label: '代理待审', value: '5', desc: '需要处理' }
];
