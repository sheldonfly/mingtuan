// 小程序 <Image> 不支持以 "/" 开头的 web 路径（如 /images/products/xxx.png），
// 这里把后端/Mock 中遗留的 Web 路径按文件名映射到 KS3 picture 示例图。
// 已经是 http(s):// / data: / 经 webpack 处理后的资源，原样透传。

import { PICTURE_IMAGES } from './picture-assets';

export const FALLBACK_IMAGE = PICTURE_IMAGES.strawberry;

// 按文件名（不含扩展名，小写）映射到远程示例图
const NAME_MAP: Record<string, string> = {
  strawberry: PICTURE_IMAGES.strawberry,
  strawberries: PICTURE_IMAGES.strawberry,
  blueberries: PICTURE_IMAGES.blueberries,
  blueberry: PICTURE_IMAGES.blueberries,
  cherries: PICTURE_IMAGES.cherries,
  cherry: PICTURE_IMAGES.cherries,
  bread: PICTURE_IMAGES.bread,
  salmon: PICTURE_IMAGES.salmon,
  apples: PICTURE_IMAGES.apples,
  apple: PICTURE_IMAGES.apples,
  matcha: PICTURE_IMAGES.matcha,
  'olive-oil': PICTURE_IMAGES.oliveOil,
  oliveoil: PICTURE_IMAGES.oliveOil,
  scarf: PICTURE_IMAGES.scarf,
  // 站点中无对应素材时降级到水果占位
  tea: PICTURE_IMAGES.strawberry
};

const URL_PREFIX_RE = /^(https?:|data:|wxfile:|cloud:|file:)/i;

export function resolveImage(src?: string | null): string {
  if (src == null) return FALLBACK_IMAGE;
  const s = String(src).trim();
  if (!s) return FALLBACK_IMAGE;
  // 远程 / 协议资源原样
  if (URL_PREFIX_RE.test(s)) return s;
  // 已被 webpack 处理过的本地资源（base64 或文件路径），通常包含 base64 或 static/
  if (s.includes('base64,') || s.includes('static/') || s.startsWith('mp_assets/')) return s;
  // 形如 /images/xxx/yyy.png 的 Web 路径：取最后一段文件名映射本地素材
  const fileMatch = s.match(/([^\/\\]+?)\.(png|jpe?g|webp|gif|svg)$/i);
  if (fileMatch) {
    const key = fileMatch[1].toLowerCase();
    return NAME_MAP[key] || FALLBACK_IMAGE;
  }
  // 既不是路径也不是合法 URL（如 "晒单"、"草莓" 这类标签字符串），统一回落
  return FALLBACK_IMAGE;
}

export function resolveImages(list?: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((x) => resolveImage(x as string | null));
}
