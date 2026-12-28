# 宣化漫游 3D · 电动车版 1.2

[打开游戏](宣化漫游3D.html)　[玩法说明](玩法说明.md)

## 网页版

运行 `node build.cjs` 即可生成 `宣化漫游3D.html`。手机与电脑共用一个文件，包含脚本、纹理和样式，无需外部服务。放到静态网站时，可将这一个文件命名为 `index.html`，用 UTF-8、text/html 提供页面。请在支持 WebGL 2 的浏览器内打开。

桌面端保留键盘与鼠标。触屏设备通过 Pointer Events 跟踪每根手指，横竖屏切换时释放操作。手机端降低材质分辨率、限制渲染像素，并在耗时偏高时进一步降采样。

## Mac 版

在配有 Xcode 命令行工具的 Mac 上先生成网页版，再运行 `bash mac/build.sh`。应用通过 AppKit 和 WKWebView 加载同一份 HTML。应用为 Apple 芯片构建，最低 macOS 14，本机临时签名，未经 Apple 公证。

## 源码

- `src/rider.js` 生成电动车、骑手、头盔、转向和车轮动画。其他车辆与行人由 `actors.js` 生成。
- `world.js` 负责城市布局与场景，`street.js` 布置圆石球和街道设施，`roundabout.js` 生成鼓楼环岛，`towers.js`、`shops.js` 和 `stalls.js` 生成建筑与摊位。
- `play.js` 负责骑行、碰撞、步行、视角与计时赛。地图、相册和触控交互见 `ui.js`，屏幕布局见 `style.css`，渲染和缩放见 `main.js`。
- 全部模型由本地 JavaScript 生成。Three.js r169 的 MIT 许可证见 `vendor/THREE-LICENSE.txt`，同时嵌入单文件。天空和地面采用 Poly Haven 的 CC0 素材，来源见[玩法说明](玩法说明.md)。

## 回归测试

在工程根目录执行。浏览器测试需安装 Playwright 及 Chromium，Mac 也可用本机 Microsoft Edge。测试辅助代码不会打包到游戏中。

| 命令 | 验证内容 |
| --- | --- |
| `node tests/host.cjs` | 本机网页加载与 9 种小屏视口的按钮可用性 |
| `node tests/mobile.cjs` | Chromium 手机视口、多点输入、旋转、步行跳跃、拍照、暂停、计时赛 |
| `node tests/route.cjs` | 桌面键鼠、相册保存、11 个路标连续通关 |
| `node tests/boundaries.cjs` | 上下车、门洞、相机、路面边界和复位 |
| `node tests/collision.cjs` | 石球间隙、城门、鼓楼岛心、碰撞后倒车 |
| `node tests/stress.cjs` | 45 组不同角度的驶近和退出 |
| `node tests/loop.cjs` | 连续操控电动车绕鼓楼一周 |
| `swift tests/native.swift` | Mac 应用内嵌网页、启动、骑行、暂停、碰撞后倒车 |
| `swift tests/native.swift --mobile` | Mac WebKit 手机尺寸和合成多指输入，未使用实体手机 |
