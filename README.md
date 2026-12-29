# 宣化漫游 3D · 电动车版 1.3

[立即试玩（GitHub Pages）](https://timelover666.github.io/xuanhua-roam-3d/) · [离线游戏](宣化漫游3D.html) · [玩法说明](玩法说明.md)

## 1.3 更新

- 191 条道路、1198 条路网边；267 栋近似细化建筑、33 条步行路径，补充炸子市街、宣府大街及拱极楼周边场景。
- 支持步行、骑电动车、驾驶游戏内汽车、虚拟购物和超市，附近的路人对白与店铺模拟广播。
- 电脑键鼠、手机触控及横竖屏适配。公开版使用程序生成的角色及车辆模型，不含私人 GLB。
- 游戏为虚构的城市漫游；沿街建筑、店招、音频及住宅细节为游戏近似或模拟，不代表真实商家营业、实际道路条件或官方授权。

## 使用与构建

下载 `宣化漫游3D.html` 后用支持 WebGL 2 的现代浏览器打开，支持离线运行。源码构建：`node build.cjs`。无网络服务、网页无第三方音频或模型请求。

路网 © OpenStreetMap contributors，ODbL 1.0；数据库见 `map-reference/`。Three.js MIT 许可证见 `vendor/THREE-LICENSE.txt`。天空及地面材质来源为 Poly Haven CC0，详细链接见玩法说明。店铺和路人台词为原创合成模拟声音。`游戏截图/` 保留为早期版本历史截图。

## 回归测试

在根目录运行 `node tests/map.cjs`。浏览器测试可安装 Playwright，或在支持的 Mac 上使用 `NODE_PATH=tests/support node tests/mobile-build.cjs`。测试覆盖路网、手机、商铺、购物、车辆与街头音效。
