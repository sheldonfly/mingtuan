import { useState } from 'react';
import { Text, View, Button, Input, Textarea } from '@tarojs/components';
import Taro, { useDidShow, useRouter } from '@tarojs/taro';
import { request } from '@/lib/api';
import { getCurrentUser } from '@/lib/storage';
import './index.scss';

type Material = {
  id: string;
  ownerUserId?: string;
  groupBuyId?: string;
  title: string;
  content: string;
  tags?: string;
  isTemplate: number;
  useCount: number;
  createdAt?: string;
};

export default function MaterialsPage() {
  const router = useRouter();
  const ownerUserId = router.params.ownerUserId || '';
  const groupBuyId = router.params.groupBuyId || '';
  const [list, setList] = useState<Material[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');

  const fetchList = async () => {
    const params: string[] = [];
    if (ownerUserId) params.push(`ownerUserId=${ownerUserId}`);
    if (groupBuyId) params.push(`groupBuyId=${groupBuyId}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    try {
      const res = await request<{ success: boolean; list: Material[] }>(
        `/api/discovery/materials${qs}`,
        { auth: false }
      );
      setList(Array.isArray(res?.list) ? res.list : []);
    } catch {
      setList([]);
    }
  };

  useDidShow(() => {
    fetchList();
  });

  const onCopy = async (m: Material) => {
    Taro.setClipboardData({ data: m.content });
    Taro.showToast({ title: '已复制', icon: 'success' });
    try {
      await request(`/api/discovery/materials/${m.id}/use`, { method: 'POST', auth: false });
    } catch {
      // ignore
    }
  };

  const onCreate = async () => {
    const user = getCurrentUser();
    if (!user || !user.id) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    if (!title.trim() || !content.trim()) {
      Taro.showToast({ title: '标题和内容不能为空', icon: 'none' });
      return;
    }
    try {
      const res = await request<{ success: boolean; message?: string }>(
        `/api/discovery/materials`,
        {
          method: 'POST',
          data: {
            ownerUserId: user.id,
            groupBuyId: groupBuyId || undefined,
            title: title.trim(),
            content: content.trim(),
            tags: tags.trim()
          }
        }
      );
      if (!res?.success) {
        Taro.showToast({ title: res?.message || '保存失败', icon: 'none' });
        return;
      }
      Taro.showToast({ title: '保存成功', icon: 'success' });
      setShowCreate(false);
      setTitle('');
      setContent('');
      setTags('');
      fetchList();
    } catch (e: any) {
      Taro.showToast({ title: e?.message || '保存失败', icon: 'none' });
    }
  };

  const me = getCurrentUser();
  const canCreate = !!me?.id;

  return (
    <View className='materials'>
      <View className='materials__header'>
        <Text className='materials__title'>📝 朋友圈素材库</Text>
        <Text className='materials__sub'>
          一键复制文案，转发即推广，含官方模板
        </Text>
        {canCreate && (
          <Button
            className='materials__create-btn'
            onClick={() => setShowCreate(true)}
          >
            + 新建我的素材
          </Button>
        )}
      </View>

      <View className='materials__list'>
        {list.length === 0 ? (
          <Text className='materials__empty'>暂无素材</Text>
        ) : (
          list.map((m) => (
            <View key={m.id} className='materials__item'>
              <View className='materials__item-row'>
                <Text className='materials__item-title'>{m.title}</Text>
                {m.isTemplate ? (
                  <Text className='materials__tpl-tag'>官方模板</Text>
                ) : null}
              </View>
              <Text className='materials__content'>{m.content}</Text>
              <View className='materials__meta'>
                <Text>
                  {m.tags || '通用'} · 使用{m.useCount}次
                </Text>
                <Button className='materials__copy' onClick={() => onCopy(m)}>
                  复制文案
                </Button>
              </View>
            </View>
          ))
        )}
      </View>

      {showCreate && (
        <View className='materials__modal-mask'>
          <View className='materials__modal'>
            <Text className='materials__modal-title'>新建素材</Text>
            <View className='materials__field'>
              <Text className='materials__label'>标题</Text>
              <Input
                className='materials__input'
                placeholder='例如：周末水果团'
                value={title}
                onInput={(e) => setTitle(e.detail.value)}
              />
            </View>
            <View className='materials__field'>
              <Text className='materials__label'>正文（支持换行）</Text>
              <Textarea
                className='materials__textarea'
                placeholder='可使用 {productName} {groupPrice} {link} 等占位符'
                value={content}
                onInput={(e) => setContent(e.detail.value)}
              />
            </View>
            <View className='materials__field'>
              <Text className='materials__label'>标签(逗号分隔)</Text>
              <Input
                className='materials__input'
                placeholder='例如：促单,水果'
                value={tags}
                onInput={(e) => setTags(e.detail.value)}
              />
            </View>
            <View className='materials__modal-actions'>
              <Button
                className='materials__modal-btn materials__modal-btn--cancel'
                onClick={() => setShowCreate(false)}
              >
                取消
              </Button>
              <Button
                className='materials__modal-btn materials__modal-btn--ok'
                onClick={onCreate}
              >
                保存素材
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
