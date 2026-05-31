import Taro from '@tarojs/taro';
import { request } from './api';

export async function readImageAsDataUrl(filePath: string): Promise<string> {
  if (isDataUrl(filePath) || isRemoteHttpUrl(filePath)) return filePath;
  try {
    const ext = imageExtension(filePath);
    const fs = Taro.getFileSystemManager();
    const data = await new Promise<string>((resolve, reject) => {
      fs.readFile({
        filePath,
        encoding: 'base64',
        success: (res) => resolve(String(res.data)),
        fail: reject
      });
    });
    return `data:image/${ext};base64,${data}`;
  } catch (error) {
    console.warn('读取本地图片失败，无法转换为 base64', filePath, error);
    return filePath;
  }
}

/**
 * 把本地图片（base64 dataURL / 临时路径）上传到后端 KS3 存储。
 * 上传成功返回 https URL，失败则回落返回原始值（本地预览仍可用）。
 */
export async function uploadImageToServer(base64DataUrl: string): Promise<string> {
  if (!base64DataUrl) return '';
  if (isRemoteHttpUrl(base64DataUrl)) return base64DataUrl;
  const data = isDataUrl(base64DataUrl) ? base64DataUrl : await readImageAsDataUrl(base64DataUrl);
  if (!isDataUrl(data)) return data;
  try {
    const res = await request<{ success: boolean; url?: string }>('/api/upload/image', {
      method: 'POST',
      data: { data }
    });
    if (res?.success && res.url) return res.url;
  } catch {
    // 上传失败：返回原始 base64，由 createTask 时后端再次尝试上传
  }
  return data;
}

function isDataUrl(value: string) {
  return /^data:image\//i.test(value);
}

function isRemoteHttpUrl(value: string) {
  return /^https?:\/\//i.test(value) && !isWechatTempPath(value);
}

function isWechatTempPath(value: string) {
  return /^https?:\/\/tmp\//i.test(value) || /^wxfile:\/\//i.test(value) || /^file:\/\//i.test(value);
}

function imageExtension(filePath: string) {
  const clean = filePath.toLowerCase().split('?')[0];
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.gif')) return 'gif';
  if (clean.endsWith('.webp')) return 'webp';
  return 'jpeg';
}
