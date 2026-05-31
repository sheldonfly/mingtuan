# 鸣团网微信小程序工程

这个目录是当前仓库中的 Taro 小程序子工程。以后可以在这里开发微信小程序页面，并自动编译成微信开发者工具可导入的代码。

## 浏览器开发 + 自动编译小程序

```bash
cd /Users/ww/Downloads/mintuan
npm run weapp:dev
```

这个命令会同时启动两件事：

```text
浏览器预览：http://localhost:3001
小程序产物：/Users/ww/Downloads/mintuan/apps/weapp/dist/weapp
```

你改 `apps/weapp/src` 下的页面，浏览器会实时刷新，同时微信小程序代码会持续重新编译。

## 只编译微信小程序

```bash
cd /Users/ww/Downloads/mintuan/apps/weapp
npm run dev:weapp
```

开发命令会监听 `src` 目录变化并持续输出到：

```text
/Users/ww/Downloads/mintuan/apps/weapp/dist/weapp
```

微信开发者工具导入：

```text
/Users/ww/Downloads/mintuan/apps/weapp
```

项目配置里的 `miniprogramRoot` 已指向 `dist/weapp/`。

## 单次构建

```bash
cd /Users/ww/Downloads/mintuan/apps/weapp
npm run build:weapp
```

## 后端地址

默认请求 Java 后端：

```text
http://127.0.0.1:8080
```

如需改地址：

```bash
TARO_APP_API_BASE='https://api.example.com' npm run weapp:dev
```

本地微信开发者工具调试时，需要在详情中勾选“不校验合法域名、web-view、TLS 版本以及 HTTPS 证书”。

## 当前已迁移页面

- 首页：`pages/index/index`
- 任务大厅：`pages/tasks/index`
- 任务详情：`pages/task-detail/index`
- 发布任务：`pages/task-publish/index`
- 登录：`pages/login/index`
- 我的：`pages/profile/index`

后续可以继续把代理中心、管理后台、订单、钱包等页面逐步迁移进 `apps/weapp/src/pages`。
