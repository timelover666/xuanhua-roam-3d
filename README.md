# 宣化漫游 3D

[打开离线游戏](宣化漫游3D.html) · [玩法说明](玩法说明.md)

全部模型均由本地 JavaScript 生成。渲染使用 Three.js r169，MIT 许可证位于 vendor/THREE-LICENSE.txt，已包含在独立 HTML 内。Mac 版通过 AppKit 和 WKWebView 运行同一游戏。

- **打包**　在本目录执行 `node build.cjs` 生成单文件版，再在安装 Xcode 命令行工具的 Mac 上执行 `bash mac/build.sh`。图标已包含，选用 `node mac/icon.cjs` 可重新生成。
- **验证**　安装 Playwright 并准备 Chromium 或 Mac 版 Microsoft Edge，执行 `node tests/route.cjs` 运行操作、拍照、存档和计时赛通关测试，再执行 `node tests/boundaries.cjs` 验证相机高度、城门通行、场景边界和摊位布局。Mac 版构建后可用 `swift tests/native.swift` 核验 WebKit 主页、加速和暂停。
- **代码**　src/world.js 负责城市路网和场景光照，towers.js、shops.js、stalls.js、actors.js 分别生成地标、街区、摊位和角色车辆。play.js 处理移动、碰撞、相机与路线，ui.js 负责地图、明信片和交互。

### 1.1 版

`art` 保存用于打包的 CC0 材质和天空图，来源见[玩法说明](玩法说明.md)。`src/surfaces.js` 负责离线纹理加载与日照，`src/street.js` 负责行道树、石球、沿街停车和喷泉。

`node tests/collision.cjs` 复测拱极楼碰撞后倒不出来的问题。用 `node tests/stress.cjs` 测试 45 组驶近、接触及倒车操作。执行 `swift tests/native.swift` 可在隔离的 WebKit 窗口中加载 Mac 应用内嵌的实际页面，验证驾驶、暂停、斜撞与倒车。测试代码不会放入游戏。
