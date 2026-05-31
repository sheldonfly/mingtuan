import { useEffect, useMemo, useState } from 'react';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { Image, ScrollView, Text, Textarea, View } from '@tarojs/components';
import { request } from '@/lib/api';
import { readImageAsDataUrl } from '@/lib/image-upload';
import { getCurrentUser } from '@/lib/storage';
import { normalizeTaskStatus, statusLabel } from '@/lib/task-utils';
import './index.scss';

type TaskManageMode = 'published' | 'executing';
type FilterTab = 'all' | 'recruiting' | 'finished' | 'pending';
type CompletionStatus = 'not_submitted' | 'submitted' | 'rejected' | 'settled';

interface TaskItem {
  id: string;
  userId?: string;
  user_id?: string;
  name?: string;
  title?: string;
  amount?: number | string;
  reward?: number | string;
  contactName?: string;
  contact_name?: string;
  contactPhone?: string;
  contact_phone?: string;
  status?: string;
  settlementStatus?: string;
  settlement_status?: string;
}

interface TaskApplication {
  id: string;
  taskId?: string;
  task_id?: string;
  taskName?: string;
  task_name?: string;
  userId?: string;
  user_id?: string;
  role?: string;
  roleIcon?: string;
  role_icon?: string;
  rolePercentage?: number | string;
  role_percentage?: number | string;
  roleRecruitCount?: number | string;
  role_recruit_count?: number | string;
  applicantName?: string;
  applicant_name?: string;
  applicantPhone?: string;
  applicant_phone?: string;
  status?: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  review_note?: string;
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
  taskTitle?: string;
  task_title?: string;
  taskAmount?: number | string;
  task_amount?: number | string;
  contactName?: string;
  contact_name?: string;
  contactPhone?: string;
  contact_phone?: string;
  createdAt?: string;
  created_at?: string;
}

interface ManageResp {
  publishedTasks?: TaskItem[];
  managedApplications?: TaskApplication[];
  executingApplications?: TaskApplication[];
  success?: boolean;
}

function pickStr(...values: Array<string | undefined | null>): string {
  for (const v of values) {
    if (v != null && v !== '') return String(v);
  }
  return '';
}

function pickNum(...values: Array<number | string | undefined | null>): number {
  for (const v of values) {
    if (v == null || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function parseImages(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      return [value];
    }
  }
  return [];
}

function previewImages(images: string[], index: number) {
  const urls = images.filter(Boolean);
  const current = urls[index] || urls[0];
  if (!current) return;
  Taro.previewImage({
    current,
    urls,
    fail: () => {
      Taro.showToast({ title: '图片暂时无法预览', icon: 'none' });
    }
  });
}

function normalizeCompletionStatus(value?: string): CompletionStatus {
  if (value === 'submitted' || value === 'rejected' || value === 'settled') return value;
  return 'not_submitted';
}

function completionStatusLabel(status: CompletionStatus) {
  if (status === 'submitted') return '待验收';
  if (status === 'rejected') return '需补充';
  if (status === 'settled') return '已结算';
  return '未提交';
}

function completionStatusTone(status: CompletionStatus) {
  if (status === 'submitted') return 'amber';
  if (status === 'rejected') return 'red';
  if (status === 'settled') return 'emerald';
  return 'gray';
}

type NormalizedManageTask = TaskItem & {
  _id: string;
  _userId: string;
  _name: string;
  _amount: number;
  _contactName: string;
  _contactPhone: string;
  _status: string;
  _statusLabel: string;
  _statusKey: 'recruiting' | 'finished';
  _settlementStatus: string;
};

function taskStatusKey(status: string, settlementStatus: string): 'recruiting' | 'finished' {
  return settlementStatus === 'settled' || normalizeTaskStatus(status) === 'finished' ? 'finished' : 'recruiting';
}

function normalizeTask(t: TaskItem): NormalizedManageTask {
  const rawStatus = pickStr(t.status);
  const settlementStatus = pickStr(t.settlementStatus, t.settlement_status);
  const statusKey = taskStatusKey(rawStatus, settlementStatus);
  return {
    ...t,
    _id: pickStr(t.id),
    _userId: pickStr(t.userId, t.user_id),
    _name: pickStr(t.name, t.title) || '未命名任务',
    _amount: pickNum(t.amount, t.reward),
    _contactName: pickStr(t.contactName, t.contact_name),
    _contactPhone: pickStr(t.contactPhone, t.contact_phone),
    _status: rawStatus,
    _statusLabel: statusKey === 'finished' ? '已结束' : statusLabel(rawStatus),
    _statusKey: statusKey,
    _settlementStatus: settlementStatus
  };
}

function normalizeApp(a: TaskApplication): TaskApplication & {
  _id: string; _taskId: string; _taskName: string; _userId: string;
  _role: string; _roleIcon: string; _rolePercentage: number; _roleRecruitCount: number;
  _applicantName: string; _applicantPhone: string; _status: 'pending' | 'approved' | 'rejected';
  _reviewNote: string; _createdAt: string; _completionStatus: CompletionStatus; _completionImages: string[];
  _completionRemark: string; _completionReviewNote: string; _taskAmount: number;
  _contactName: string; _contactPhone: string;
} {
  let createdAt = pickStr(a.createdAt, a.created_at);
  if (createdAt) {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) {
      createdAt = `${d.getMonth() + 1}/${d.getDate()}`;
    }
  }
  const rawStatus = pickStr(a.status) || 'pending';
  const status = (rawStatus === 'approved' || rawStatus === 'rejected') ? rawStatus : 'pending';
  return {
    ...a,
    _id: pickStr(a.id),
    _taskId: pickStr(a.taskId, a.task_id),
    _taskName: pickStr(a.taskName, a.task_name, a.taskTitle, a.task_title),
    _userId: pickStr(a.userId, a.user_id),
    _role: pickStr(a.role) || '协作者',
    _roleIcon: pickStr(a.roleIcon, a.role_icon) || '🤝',
    _rolePercentage: pickNum(a.rolePercentage, a.role_percentage),
    _roleRecruitCount: Math.max(1, pickNum(a.roleRecruitCount, a.role_recruit_count) || 1),
    _applicantName: pickStr(a.applicantName, a.applicant_name) || '匿名',
    _applicantPhone: pickStr(a.applicantPhone, a.applicant_phone),
    _status: status,
    _reviewNote: pickStr(a.reviewNote, a.review_note),
    _createdAt: createdAt || '今日',
    _completionStatus: normalizeCompletionStatus(pickStr(a.completionStatus, a.completion_status)),
    _completionImages: parseImages(a.completionImages || a.completion_images),
    _completionRemark: pickStr(a.completionRemark, a.completion_remark),
    _completionReviewNote: pickStr(a.completionReviewNote, a.completion_review_note),
    _taskAmount: pickNum(a.taskAmount, a.task_amount),
    _contactName: pickStr(a.contactName, a.contact_name),
    _contactPhone: pickStr(a.contactPhone, a.contact_phone)
  };
}

function applicationReward(taskAmount: number, rolePercentage: number, roleRecruitCount: number) {
  if (!taskAmount || !rolePercentage) return '0.00';
  return (taskAmount * rolePercentage / 100 / Math.max(1, roleRecruitCount)).toFixed(2);
}

export default function TaskManagePage() {
  const router = useRouter();
  const user = getCurrentUser();
  const [taskManageMode, setTaskManageMode] = useState<TaskManageMode>(
    router.params.mode === 'executing' ? 'executing' : 'published'
  );
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  const [publishedTasks, setPublishedTasks] = useState<ReturnType<typeof normalizeTask>[]>([]);
  const [managedApplications, setManagedApplications] = useState<ReturnType<typeof normalizeApp>[]>([]);
  const [executingApplications, setExecutingApplications] = useState<ReturnType<typeof normalizeApp>[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await request<ManageResp>(`/api/tasks/manage?userId=${encodeURIComponent(user.id)}`, { auth: false });
      setPublishedTasks((data.publishedTasks || []).map(normalizeTask));
      setManagedApplications((data.managedApplications || []).map(normalizeApp));
      setExecutingApplications((data.executingApplications || []).map(normalizeApp));
    } catch {
      // 离线/未启动后端 → 保持空数据，不阻塞
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user?.id]);

  useDidShow(() => {
    if (router.params.mode === 'executing') setTaskManageMode('executing');
    void loadData();
  });

  const pendingApplications = useMemo(
    () => managedApplications.filter((a) => a._status === 'pending'),
    [managedApplications]
  );

  const visibleTasks = useMemo(() => {
    if (activeFilter === 'pending') {
      const pendingTaskIds = new Set(pendingApplications.map((a) => a._taskId));
      return publishedTasks.filter((task) => pendingTaskIds.has(task._id));
    }
    if (activeFilter === 'recruiting') return publishedTasks.filter((task) => task._statusKey === 'recruiting');
    if (activeFilter === 'finished') return publishedTasks.filter((task) => task._statusKey === 'finished');
    return publishedTasks;
  }, [activeFilter, pendingApplications, publishedTasks]);

  const displayGroups = useMemo(() => {
    const grouped = new Map<string, ReturnType<typeof normalizeApp>[]>();
    for (const task of visibleTasks) grouped.set(task._id, []);
    const sourceApps = activeFilter === 'pending' ? pendingApplications : managedApplications;
    for (const app of sourceApps) {
      if (!grouped.has(app._taskId)) continue;
      grouped.get(app._taskId)?.push(app);
    }
    return grouped;
  }, [activeFilter, managedApplications, pendingApplications, visibleTasks]);

  const totalPending = pendingApplications.length;
  const totalRecruiting = publishedTasks.filter((task) => task._statusKey === 'recruiting').length;
  const totalFinished = publishedTasks.filter((task) => task._statusKey === 'finished').length;

  const switchMode = (mode: TaskManageMode) => {
    setTaskManageMode(mode);
    setExpandedTaskId(null);
  };

  const handleReview = async (applicationId: string, approved: boolean) => {
    if (!user?.id) return;
    try {
      const data = await request<{ success?: boolean; message?: string }>(`/api/task-applications/${encodeURIComponent(applicationId)}`, {
        method: 'PUT',
        data: { approved, reviewerId: user.id, status: approved ? 'approved' : 'rejected' }
      });
      if (data.success === false) {
        await loadData();
        throw new Error(data.message || '操作失败');
      }
      Taro.showToast({ title: approved ? '已通过' : '已拒绝', icon: 'success', duration: 1200 });
      await loadData();
    } catch (err) {
      Taro.showToast({
        title: err instanceof Error ? err.message : '操作失败',
        icon: 'none',
        duration: 1800
      });
    }
  };

  const handleCompletionReview = async (applicationId: string, approved: boolean) => {
    if (!user?.id) return;
    try {
      const data = await request<{ success?: boolean; message?: string }>(
        `/api/task-applications/${encodeURIComponent(applicationId)}/completion-review`,
        {
          method: 'PUT',
          data: {
            approved,
            status: approved ? 'approved' : 'rejected',
            reviewerId: user.id,
            note: approved ? '完成凭证审核通过' : '完成凭证未通过，请补充后重新提交'
          }
        }
      );
      if (data.success === false) throw new Error(data.message || '操作失败');
      Taro.showToast({ title: approved ? '已结算' : '已驳回', icon: 'success', duration: 1200 });
      await loadData();
    } catch (err) {
      Taro.showToast({
        title: err instanceof Error ? err.message : '操作失败',
        icon: 'none',
        duration: 1800
      });
    }
  };

  const filterCfgs: Array<[FilterTab, string]> = [
    ['all', '全部'],
    ['recruiting', '招募中'],
    ['finished', '已结束'],
    ['pending', '待审核']
  ];

  const handleFinishTask = async (task: ReturnType<typeof normalizeTask>) => {
    if (!user?.id) return;
    if (task._statusKey === 'finished') {
      Taro.showToast({ title: '任务已结束', icon: 'none' });
      return;
    }
    const confirmed = await Taro.showModal({
      title: '结束任务',
      content: '结束后将释放托管资金，并按已验收通过的人员结算。确认结束？',
      confirmText: '结束',
      confirmColor: '#dc2626'
    });
    if (!confirmed.confirm) return;
    try {
      const data = await request<{ success?: boolean; message?: string }>(`/api/tasks/${encodeURIComponent(task._id)}/complete`, {
        method: 'POST',
        data: { userId: user.id }
      });
      if (data.success === false) throw new Error(data.message || '无法结束任务');
      Taro.showToast({ title: '任务已结束', icon: 'success', duration: 1200 });
      await loadData();
    } catch (err) {
      Taro.showToast({
        title: err instanceof Error ? err.message : '无法结束任务',
        icon: 'none',
        duration: 2200
      });
    }
  };

  const handleDeleteTask = async (task: ReturnType<typeof normalizeTask>) => {
    if (!user?.id) return;
    if (task._statusKey !== 'finished') {
      Taro.showToast({ title: '只有已结束任务可删除', icon: 'none' });
      return;
    }
    const confirmed = await Taro.showModal({
      title: '删除任务',
      content: '删除后任务及相关申请记录将从任务管理中移除，确认删除？',
      confirmText: '删除',
      confirmColor: '#dc2626'
    });
    if (!confirmed.confirm) return;
    try {
      const data = await request<{ success?: boolean; message?: string }>(`/api/tasks/${encodeURIComponent(task._id)}`, {
        method: 'DELETE',
        data: { userId: user.id }
      });
      if (data.success === false) throw new Error(data.message || '无法删除任务');
      Taro.showToast({ title: '已删除', icon: 'success', duration: 1200 });
      if (expandedTaskId === task._id) setExpandedTaskId(null);
      await loadData();
    } catch (err) {
      Taro.showToast({
        title: err instanceof Error ? err.message : '无法删除任务',
        icon: 'none',
        duration: 2200
      });
    }
  };

  const filterEmptyText =
    activeFilter === 'all'
      ? '任务'
      : activeFilter === 'recruiting'
        ? '招募中任务'
        : activeFilter === 'finished'
          ? '已结束任务'
          : '待审核申请';

  return (
    <View className="tm-page">
      <View className="tm-header">
        <View className="tm-modes">
          <View
            className={`tm-mode ${taskManageMode === 'published' ? 'tm-mode--active' : ''}`}
            onClick={() => switchMode('published')}
          >
            <Text className="tm-mode__icon">📋</Text>
            <Text className="tm-mode__text">我发布的</Text>
            <Text className={`tm-mode__count ${taskManageMode === 'published' ? 'tm-mode__count--active' : ''}`}>
              {publishedTasks.length}
            </Text>
          </View>
          <View
            className={`tm-mode ${taskManageMode === 'executing' ? 'tm-mode--active' : ''}`}
            onClick={() => switchMode('executing')}
          >
            <Text className="tm-mode__icon">▶</Text>
            <Text className="tm-mode__text">执行任务</Text>
            <Text className={`tm-mode__count ${taskManageMode === 'executing' ? 'tm-mode__count--active' : ''}`}>
              {executingApplications.length}
            </Text>
          </View>
        </View>

        {taskManageMode === 'published' && (
          <>
            <View className="tm-stats">
              <View className="tm-stat">
                <Text className="tm-stat__num">{publishedTasks.length}</Text>
                <Text className="tm-stat__label">全部</Text>
              </View>
              <View className="tm-stat">
                <Text className="tm-stat__num tm-stat__num--emerald">{totalRecruiting}</Text>
                <Text className="tm-stat__label">招募中</Text>
              </View>
              <View className="tm-stat">
                <Text className="tm-stat__num tm-stat__num--red">{totalFinished}</Text>
                <Text className="tm-stat__label">已结束</Text>
              </View>
              <View className="tm-stat">
                <Text className="tm-stat__num tm-stat__num--amber">{totalPending}</Text>
                <Text className="tm-stat__label">待审核</Text>
              </View>
            </View>

            <View className="tm-filters">
              {filterCfgs.map(([key, label]) => (
                <View
                  key={key}
                  className={`tm-filter ${activeFilter === key ? 'tm-filter--active' : ''}`}
                  onClick={() => setActiveFilter(key)}
                >
                  <Text className="tm-filter__text">{label}</Text>
                  {key === 'pending' && totalPending > 0 && (
                    <Text className="tm-filter__badge">{totalPending}</Text>
                  )}
                </View>
              ))}
            </View>
          </>
        )}
      </View>

      <ScrollView className="tm-scroll" scrollY enhanced showScrollbar={false}>
        {taskManageMode === 'executing' ? (
          executingApplications.length === 0 ? (
            <View className="tm-empty">
              <View className="tm-empty__icon"><Text>▶</Text></View>
              <Text className="tm-empty__title">{loading ? '加载中…' : '暂无执行任务'}</Text>
              <Text className="tm-empty__desc">申请通过后，会在这里显示您接下的任务</Text>
            </View>
          ) : (
            <View className="tm-list">
              {executingApplications.map((app) => {
                const task = publishedTasks.find((t) => t._id === app._taskId);
                const taskAmount = task?._amount || app._taskAmount;
                const reward = applicationReward(taskAmount, app._rolePercentage, app._roleRecruitCount);
                return (
                  <ExecutionCard
                    key={app._id}
                    application={app}
                    task={task}
                    reward={reward}
                    onSubmitted={loadData}
                  />
                );
              })}
            </View>
          )
        ) : displayGroups.size === 0 ? (
          <View className="tm-empty">
            <View className="tm-empty__icon"><Text>📥</Text></View>
            <Text className="tm-empty__title">{loading ? '加载中…' : `暂无${filterEmptyText}`}</Text>
            <Text className="tm-empty__desc">您发布的任务收到申请后会在这里显示</Text>
          </View>
        ) : (
          <View className="tm-list">
            {Array.from(displayGroups.entries()).map(([taskId, apps]) => {
                const task = publishedTasks.find((t) => t._id === taskId);
                if (!task) return null;
                const isExpanded = expandedTaskId === taskId;
                const taskPending = apps.filter((a) => a._status === 'pending').length;
                const taskFinished = task._statusKey === 'finished';
                const showFinishAction = (activeFilter === 'all' || activeFilter === 'recruiting') && !taskFinished;
                const showDeleteAction = taskFinished;

                return (
                  <View className="tm-group" key={taskId}>
                  <View
                    className="tm-group__head"
                    onClick={() => setExpandedTaskId(isExpanded ? null : taskId)}
                  >
                    <View className="tm-group__icon">
                      <Text className="tm-group__icon-glyph">📋</Text>
                    </View>
                    <View className="tm-group__info">
                      <Text className="tm-group__title">{task._name}</Text>
                      <View className="tm-group__meta">
                        <Text className="tm-group__meta-text">¥{task._amount.toLocaleString()}</Text>
                        <Text className="tm-group__meta-sep">|</Text>
                        <Text className="tm-group__meta-text">{apps.length} 个申请</Text>
                        <Text className={taskFinished ? 'tm-group__done' : 'tm-group__open'}>{task._statusLabel}</Text>
                        {taskPending > 0 && (
                          <Text className="tm-group__pending">{taskPending} 待审核</Text>
                        )}
                      </View>
                    </View>
                    {(showFinishAction || showDeleteAction) && (
                      <View className="tm-group__actions">
                        {showFinishAction && (
                          <View
                            className="tm-group__finish"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleFinishTask(task);
                            }}
                          >
                            <Text className="tm-group__finish-text">结束</Text>
                          </View>
                        )}
                        {showDeleteAction && (
                          <View
                            className="tm-group__delete"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleDeleteTask(task);
                            }}
                          >
                            <Text className="tm-group__delete-text">删除</Text>
                          </View>
                        )}
                      </View>
                    )}
                    <Text className={`tm-group__chevron ${isExpanded ? 'tm-group__chevron--up' : ''}`}>⌄</Text>
                  </View>

                  {isExpanded && (
                    <View className="tm-group__body">
                      {apps.length === 0 ? (
                        <View className="tm-group__empty">
                          <Text className="tm-group__empty-text">暂无申请</Text>
                        </View>
                      ) : (
                        apps.map((app) => (
                          <ApplicationCard
                            key={app._id}
                            application={app}
                            onApprove={() => handleReview(app._id, true)}
                            onReject={() => handleReview(app._id, false)}
                            onCompletionApprove={() => handleCompletionReview(app._id, true)}
                            onCompletionReject={() => handleCompletionReview(app._id, false)}
                          />
                        ))
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        <View className="tm-scroll-bottom" />
      </ScrollView>
    </View>
  );
}

function ExecutionCard({
  application,
  task,
  reward,
  onSubmitted
}: {
  application: ReturnType<typeof normalizeApp>;
  task?: ReturnType<typeof normalizeTask>;
  reward: string;
  onSubmitted: () => void | Promise<void>;
}) {
  const user = getCurrentUser();
  const [images, setImages] = useState<string[]>(application._completionImages);
  const [remark, setRemark] = useState(application._completionRemark);
  const [submitting, setSubmitting] = useState(false);
  const completionTone = completionStatusTone(application._completionStatus);

  const chooseImages = async () => {
    if (application._completionStatus === 'submitted' || application._completionStatus === 'settled') return;
    try {
      const result = await Taro.chooseImage({
        count: Math.max(1, 6 - images.length),
        sizeType: ['compressed'],
        sourceType: ['album', 'camera']
      });
      const next = await Promise.all(result.tempFilePaths.map(readImageAsDataUrl));
      setImages((prev) => [...prev, ...next].slice(0, 6));
    } catch {
      // 用户取消选择时保持当前图片
    }
  };

  const removeImage = (index: number) => {
    if (application._completionStatus === 'submitted' || application._completionStatus === 'settled') return;
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const submitCompletion = async () => {
    if (!user?.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (images.length === 0) {
      Taro.showToast({ title: '请上传完成图片', icon: 'none' });
      return;
    }
    setSubmitting(true);
    try {
      const data = await request<{ success?: boolean; message?: string }>(
        `/api/task-applications/${encodeURIComponent(application._id)}/completion`,
        {
          method: 'POST',
          data: {
            userId: user.id,
            images,
            remark: remark.trim()
          }
        }
      );
      if (data.success === false) throw new Error(data.message || '提交失败');
      Taro.showToast({ title: '已提交验收', icon: 'success' });
      await onSubmitted();
    } catch (err) {
      Taro.showToast({ title: err instanceof Error ? err.message : '提交失败', icon: 'none' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="tm-exec">
      <View className="tm-exec__head">
        <View className="tm-exec__icon">
          <Text className="tm-exec__icon-glyph">▶</Text>
        </View>
        <View className="tm-exec__head-info">
          <View className="tm-exec__tags">
            <Text className="tm-tag tm-tag--emerald">执行中</Text>
            <Text className="tm-tag tm-tag--cyan">{application._role}</Text>
            <Text className={`tm-tag tm-tag--${completionTone}`}>
              {completionStatusLabel(application._completionStatus)}
            </Text>
          </View>
          <Text className="tm-exec__title">{task?._name || application._taskName || '任务'}</Text>
          <View className="tm-exec__meta">
            <Text className="tm-exec__meta-icon">{application._roleIcon}</Text>
            <Text className="tm-exec__meta-text">{application._rolePercentage}% 分账</Text>
            <Text className="tm-exec__meta-sep">|</Text>
            <Text className="tm-exec__meta-text">招募 {application._roleRecruitCount} 人</Text>
            <Text className="tm-exec__meta-sep">|</Text>
            <Text className="tm-exec__meta-text">{application._createdAt} 通过</Text>
          </View>
        </View>
      </View>

      <View className="tm-exec__grid">
        <View className="tm-exec__cell tm-exec__cell--emerald">
          <View className="tm-exec__cell-head tm-exec__cell-head--emerald">
            <Text className="tm-exec__cell-icon">¥</Text>
            <Text className="tm-exec__cell-label">预计收益</Text>
          </View>
          <Text className="tm-exec__cell-num tm-exec__cell-num--emerald">¥{reward}</Text>
        </View>
        <View className="tm-exec__cell tm-exec__cell--gray">
          <View className="tm-exec__cell-head">
            <Text className="tm-exec__cell-icon">验</Text>
            <Text className="tm-exec__cell-label">验收状态</Text>
          </View>
          <Text className="tm-exec__cell-num">{completionStatusLabel(application._completionStatus)}</Text>
        </View>
      </View>

      <View className="tm-exec__contact">
        <View className="tm-exec__contact-row">
          <Text className="tm-exec__contact-icon">👤</Text>
          <Text className="tm-exec__contact-key">发布者</Text>
          <Text className="tm-exec__contact-val">{task?._contactName || application._contactName || '—'}</Text>
        </View>
        {(task?._contactPhone || application._contactPhone) && (
          <View className="tm-exec__contact-row">
            <Text className="tm-exec__contact-icon tm-exec__contact-icon--emerald">📞</Text>
            <Text className="tm-exec__contact-key">电话</Text>
            <Text className="tm-exec__contact-val">{task?._contactPhone || application._contactPhone}</Text>
          </View>
        )}
      </View>

      <View className="tm-proof">
        <View className="tm-proof__head">
          <Text className="tm-proof__title">完成凭证</Text>
          {application._completionStatus === 'rejected' && application._completionReviewNote && (
            <Text className="tm-proof__reject">{application._completionReviewNote}</Text>
          )}
        </View>
        {images.length > 0 && (
          <View className="tm-proof__images">
            {images.map((src, index) => (
              <View className="tm-proof__image-wrap" key={`${src}-${index}`} onClick={() => previewImages(images, index)}>
                <Image className="tm-proof__image" src={src} mode="aspectFill" />
                {(application._completionStatus === 'not_submitted' || application._completionStatus === 'rejected') && (
                  <Text
                    className="tm-proof__remove"
                    onClick={(event) => {
                      event.stopPropagation();
                      removeImage(index);
                    }}
                  >
                    ×
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
        {(application._completionStatus === 'not_submitted' || application._completionStatus === 'rejected') && (
          <>
            <View className="tm-proof__upload" onClick={chooseImages}>
              <Text className="tm-proof__upload-icon">+</Text>
              <Text className="tm-proof__upload-text">{images.length > 0 ? '继续添加图片' : '上传完成图片'}</Text>
            </View>
            <Textarea
              className="tm-proof__textarea"
              value={remark}
              maxlength={200}
              placeholder="补充说明，例如完成时间、交付内容等"
              onInput={(e) => setRemark(e.detail.value)}
            />
            <View className="tm-proof__submit" onClick={submitCompletion}>
              <Text>{submitting ? '提交中...' : '提交给发布者审核'}</Text>
            </View>
          </>
        )}
        {application._completionStatus === 'submitted' && (
          <Text className="tm-proof__waiting">已提交，等待发布者审核。</Text>
        )}
        {application._completionStatus === 'settled' && (
          <Text className="tm-proof__settled">发布者已验收通过，分账收益已进入钱包。</Text>
        )}
      </View>
    </View>
  );
}

function ApplicationCard({
  application,
  onApprove,
  onReject,
  onCompletionApprove,
  onCompletionReject
}: {
  application: ReturnType<typeof normalizeApp>;
  onApprove: () => void | Promise<void>;
  onReject: () => void | Promise<void>;
  onCompletionApprove: () => void | Promise<void>;
  onCompletionReject: () => void | Promise<void>;
}) {
  const [showConfirm, setShowConfirm] = useState<'approve' | 'reject' | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [completionReviewing, setCompletionReviewing] = useState(false);

  const tone = application._status; // pending / approved / rejected
  const statusText = tone === 'pending' ? '待审核' : tone === 'approved' ? '已通过' : '已拒绝';
  const statusIcon = tone === 'pending' ? '🕒' : tone === 'approved' ? '✓' : '✗';
  const rejectedByFull = tone === 'rejected' && application._reviewNote === '名额满';
  const stampText = tone === 'approved' ? '通过' : rejectedByFull ? '名额满' : '拒绝';

  const confirmReview = async () => {
    if (!showConfirm || reviewing || tone !== 'pending') return;
    setReviewing(true);
    try {
      if (showConfirm === 'approve') await onApprove();
      else await onReject();
      setShowConfirm(null);
    } finally {
      setReviewing(false);
    }
  };

  const confirmCompletionReview = async (approved: boolean) => {
    if (completionReviewing || application._completionStatus !== 'submitted') return;
    setCompletionReviewing(true);
    try {
      if (approved) await onCompletionApprove();
      else await onCompletionReject();
    } finally {
      setCompletionReviewing(false);
    }
  };

  return (
    <View className={`tm-app tm-app--${tone}`}>
      {(tone === 'approved' || tone === 'rejected') && (
        <View className={`tm-app__stamp ${tone === 'approved' ? 'tm-app__stamp--approved' : rejectedByFull ? 'tm-app__stamp--full' : 'tm-app__stamp--rejected'}`}>
          <Text className="tm-app__stamp-text">{stampText}</Text>
        </View>
      )}
      <View className="tm-app__head">
        <View className={`tm-app__avatar tm-app__avatar--${tone}`}>
          <Text className="tm-app__avatar-text">{(application._applicantName || '？').charAt(0)}</Text>
        </View>
        <View className="tm-app__info">
          <View className="tm-app__name-row">
            <Text className="tm-app__name">{application._applicantName}</Text>
            <View className={`tm-app__status tm-app__status--${tone}`}>
              <Text className="tm-app__status-icon">{statusIcon}</Text>
              <Text className="tm-app__status-text">{statusText}</Text>
            </View>
          </View>
          <View className="tm-app__role-row">
            <Text className="tm-app__role-icon">{application._roleIcon}</Text>
            <Text className="tm-app__role-name">{application._role}</Text>
            <Text className="tm-app__role-pct">{application._rolePercentage}%</Text>
            <Text className="tm-app__role-reward">招募 {application._roleRecruitCount} 人</Text>
          </View>
          <View className="tm-app__phone-row">
            <Text className="tm-app__phone-icon">📞</Text>
            <Text className="tm-app__phone-text">{application._applicantPhone || '—'}</Text>
            <Text className="tm-app__phone-sep">|</Text>
            <Text className="tm-app__phone-time">{application._createdAt}</Text>
          </View>
          {tone === 'approved' && (
            <View className="tm-app__completion-line">
              <Text className={`tm-tag tm-tag--${completionStatusTone(application._completionStatus)}`}>
                {completionStatusLabel(application._completionStatus)}
              </Text>
              {application._completionRemark && (
                <Text className="tm-app__completion-text">{application._completionRemark}</Text>
              )}
            </View>
          )}
          {tone === 'rejected' && application._reviewNote && (
            <View className="tm-app__completion-line">
              <Text className="tm-tag tm-tag--red">{application._reviewNote}</Text>
            </View>
          )}
        </View>
      </View>

      {tone === 'approved' && application._completionImages.length > 0 && (
        <View className="tm-app__proof">
          {application._completionStatus === 'settled' && (
            <View className="tm-app__stamp tm-app__stamp--settled">
              <Text className="tm-app__stamp-text">验收通过</Text>
            </View>
          )}
          <View className="tm-app__proof-images">
            {application._completionImages.map((src, index) => (
              <Image
                className="tm-app__proof-image"
                src={src}
                mode="aspectFill"
                key={`${src}-${index}`}
                onClick={() => previewImages(application._completionImages, index)}
              />
            ))}
          </View>
          {application._completionReviewNote && application._completionStatus !== 'submitted' && (
            <Text className={`tm-app__proof-note tm-app__proof-note--${completionStatusTone(application._completionStatus)}`}>
              {application._completionReviewNote}
            </Text>
          )}
        </View>
      )}

      {tone === 'pending' && (
        <View className="tm-app__actions">
          {showConfirm === null ? (
            <View className="tm-app__buttons">
              <View
                className={`tm-app__btn tm-app__btn--approve ${reviewing ? 'tm-app__btn--disabled' : ''}`}
                onClick={() => {
                  if (reviewing) return;
                  setShowConfirm('approve');
                }}
              >
                <Text className="tm-app__btn-icon">✓</Text>
                <Text className="tm-app__btn-text">通过</Text>
              </View>
              <View
                className={`tm-app__btn tm-app__btn--reject ${reviewing ? 'tm-app__btn--disabled' : ''}`}
                onClick={() => {
                  if (reviewing) return;
                  setShowConfirm('reject');
                }}
              >
                <Text className="tm-app__btn-icon">✗</Text>
                <Text className="tm-app__btn-text">拒绝</Text>
              </View>
            </View>
          ) : (
            <View className="tm-app__confirm">
              <Text className={`tm-app__confirm-icon ${showConfirm === 'approve' ? 'tm-app__confirm-icon--ok' : 'tm-app__confirm-icon--err'}`}>⚠</Text>
              <Text className="tm-app__confirm-text">
                确认{showConfirm === 'approve' ? '通过' : '拒绝'} {application._applicantName} 的「{application._role}」申请？
              </Text>
              <View
                className={`tm-app__confirm-ok ${showConfirm === 'approve' ? 'tm-app__confirm-ok--green' : 'tm-app__confirm-ok--red'} ${reviewing ? 'tm-app__confirm-ok--disabled' : ''}`}
                onClick={confirmReview}
              >
                <Text className="tm-app__confirm-ok-text">{reviewing ? '处理中' : '确认'}</Text>
              </View>
              <View
                className={`tm-app__confirm-cancel ${reviewing ? 'tm-app__confirm-cancel--disabled' : ''}`}
                onClick={() => {
                  if (reviewing) return;
                  setShowConfirm(null);
                }}
              >
                <Text className="tm-app__confirm-cancel-text">取消</Text>
              </View>
            </View>
          )}
        </View>
      )}

      {tone === 'approved' && application._completionStatus === 'submitted' && (
        <View className="tm-app__actions">
          <View className="tm-app__buttons">
            <View
              className={`tm-app__btn tm-app__btn--approve ${completionReviewing ? 'tm-app__btn--disabled' : ''}`}
              onClick={() => confirmCompletionReview(true)}
            >
              <Text className="tm-app__btn-icon">✓</Text>
              <Text className="tm-app__btn-text">{completionReviewing ? '处理中...' : '验收并结算'}</Text>
            </View>
            <View
              className={`tm-app__btn tm-app__btn--reject ${completionReviewing ? 'tm-app__btn--disabled' : ''}`}
              onClick={() => confirmCompletionReview(false)}
            >
              <Text className="tm-app__btn-icon">✗</Text>
              <Text className="tm-app__btn-text">驳回补充</Text>
            </View>
          </View>
        </View>
      )}

      {tone === 'approved' && application._completionStatus === 'not_submitted' && (
        <Text className="tm-app__waiting">等待执行者上传完成图片。</Text>
      )}
    </View>
  );
}
