export type User = {
  id: string;
  name?: string;
  nickname?: string;
  avatar?: string;
  intro?: string;
  phone?: string;
  role?: string;
  shareCode?: string;
  verified?: boolean;
  faceVerified?: boolean;
  isVerified?: boolean;
  memberLevel?: string;
};

export type TaskItem = {
  id: string;
  userId?: string;
  user_id?: string;
  publisherUserId?: string;
  title?: string;
  name?: string;
  description?: string;
  content?: string;
  images?: string[] | string;
  contactName?: string;
  contactPhone?: string;
  status?: string;
  reward?: number;
  amount?: number;
  depositAmount?: number;
  publisherName?: string;
  publisherAvatar?: string;
  publisher_avatar?: string;
  userAvatar?: string;
  user_avatar?: string;
  avatar?: string;
  publisher?: {
    name?: string;
    avatar?: string;
  };
  publisherPhone?: string;
  category?: string;
  createdAt?: string;
  created_at?: string;
  shareRules?: ShareRule[] | string;
  commissionRoles?: ShareRule[] | string;
};

export type TaskLifecycleStatus = 'recruiting' | 'finished';

export type ShareRule = {
  id?: string;
  role: string;
  percentage: number;
  recruitCount?: number;
  recruit_count?: number | string;
  icon?: string;
  color?: string;
};

export type TaskApplication = {
  id: string;
  taskId: string;
  task_id?: string;
  userId: string;
  user_id?: string;
  taskName?: string;
  task_name?: string;
  role: string;
  roleIcon?: string;
  role_icon?: string;
  rolePercentage?: number;
  role_percentage?: number | string;
  roleRecruitCount?: number;
  role_recruit_count?: number | string;
  applicantName?: string;
  applicant_name?: string;
  applicantPhone?: string;
  applicant_phone?: string;
  status?: 'pending' | 'approved' | 'rejected' | string;
  completionStatus?: string;
  completion_status?: string;
  completionImages?: string[] | string;
  completion_images?: string[] | string;
  completionRemark?: string;
  completion_remark?: string;
  completionReviewNote?: string;
  completion_review_note?: string;
  completionSubmittedAt?: string;
  completion_submitted_at?: string;
  completionReviewedAt?: string;
  completion_reviewed_at?: string;
  taskTitle?: string;
  task_title?: string;
  taskAmount?: number | string;
  task_amount?: number | string;
  contactName?: string;
  contact_name?: string;
  contactPhone?: string;
  contact_phone?: string;
};

export type NormalizedTask = {
  id: string;
  userId: string;
  title: string;
  content: string;
  images: string[];
  contactName: string;
  contactPhone: string;
  amount: number;
  depositAmount: number;
  publisherName: string;
  publisherAvatar: string;
  category: string;
  status: TaskLifecycleStatus;
  createdAt: string;
  shareRules: ShareRule[];
};

export type ApiResult<T> = T & {
  success?: boolean;
  message?: string;
};

export type HelpSellConfig = {
  id: string;
  groupBuyId: string;
  ownerUserId: string;
  commissionType: 'fixed' | 'percent' | 'free_price';
  commissionAmount: number;
  commissionRate: number;
  minPrice: number;
  allowFreePrice: boolean;
  maxSellers: number;
  currentSellers: number;
  status: string;
  title?: string;
  groupPrice?: number;
  productName?: string;
  images?: string[] | string;
};

export type HelpSellRelation = {
  id: string;
  configId: string;
  sellerUserId: string;
  customPrice: number;
  totalOrders: number;
  totalSales: number;
  totalCommission: number;
  status: string;
  title?: string;
  groupPrice?: number;
  commissionType?: string;
  commissionAmount?: number;
  commissionRate?: number;
};

export type HelpSellCommission = {
  id: string;
  relationId: string;
  orderId: string;
  sellerUserId: string;
  ownerUserId: string;
  orderAmount: number;
  commissionAmount: number;
  status: 'pending' | 'settled' | 'cancelled';
  settledAt?: string;
  createdAt?: string;
};
