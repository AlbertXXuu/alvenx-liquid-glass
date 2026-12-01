# 玻璃界面模块

| 用途 | React 入口 | 样式与资源 |
| --- | --- | --- |
| 品牌页头、导航、站点按钮 | 保留原生链接和按钮，使用浏览器增强接口 | `@alvenx/liquid-glass/native.css` 与 `@alvenx/liquid-glass/native.js` |
| 按钮、输入、菜单触发器 | `LiquidControl`、`MenuToggle` | `@alvenx/liquid-glass/styles.css` |
| 滑条、开关、数字输入与共享参数 | `GlassSlider`、`GlassSwitch`、`GlassNumber`、`useGlassSettings` | `@alvenx/liquid-glass/styles.css` |
| 输入区与可滚动内容 | `GlassPanel`，输入与内容由调用者提供 | `@alvenx/liquid-glass/styles.css` |
| 可拖动文字透镜 | `TextLensStudy`，以 `initialText` 提供首份可编辑文本 | `@alvenx/liquid-glass/styles.css` 与 `@alvenx/liquid-glass/text-lens.css` |
| 环境和定向光 | `ControlledScene`、`ControlledSource`、`useStudioLight`、`GlassClock` | 与所属界面共用材质参数和设备动效设定 |
| 体积玻璃与形变 | `VolumeStage`、`BuddingLink`、`VolumeBuddingLink`、`WorkspaceVolume` | `budding-volume.css` 或 `workspace-volume.css`，按组件单独导入 |

React 从包根导入。以 `.alvenx-design` 包住组件，使用同一个 `useGlassSettings()` 返回的 `clock`、`settings` 和 `reduced`。在顶部渲染 `useStudioLight(clock, root, settings.ambient, reduced)` 的 SVG 定义。文字透镜使用原生输入编辑与选区，指针或方向键移动光学覆盖层。插入体积组件时使用它们自己的布局容器与业务回调。玻璃的层级、曲线和材质参数可见[集成指南](integration.md)、[设计语言](design-language.md)及[文字透镜](text-lens.md)。

原生页面从同一个版本提供头部字标与样式，在外层使用 `.ax-glass-system`。页头带 `class="ax-product-header ax-glass-chrome" data-ax-header-optics`，导航链接使用 `.ax-glass-nav-item` 与内层 `.ax-glass-nav-label`。品牌字标为 `type="button" data-alvenx-home`，读写页面状态仍由各项目负责。调用 `mountNativeGlass(document)` 后，鼠标悬停增强会采样当前导航字形。使用原生 `<details>` 作为页头语言或其他有字披露控件时，在 `<summary class="ax-glass-nav-item">` 上增加 `data-ax-header-disclosure`，文字继续使用 `.ax-glass-nav-label`，透射与相邻导航共用绘制流程；组件卸载时调用返回的清理函数。CSS 管理按下、悬停、焦点和方向光。减少动态、强制颜色和 WebGL 不可用时仍保留原生导航。

```js
import '@alvenx/liquid-glass/native.css';
import { mountNativeGlass } from '@alvenx/liquid-glass/native.js';

const dispose = mountNativeGlass(document);
// Call dispose() when the host removes its glass navigation.
```

`npm ci` 后运行 `npm run build:lib` 生成模块与类型，运行 `npm run build:showcase` 重建展示。原生页面可用 `node scripts/build-header-transmission.mjs <输出目录>` 只生成浏览器入口。一个页面混用多个 React 部件时沿用同一时钟。先检查常态、鼠标悬停、按下和键盘焦点，再检查窄屏、减少动态和透明度降级。页面源码和包目录可在对应的 GitHub 标签查阅，授权范围见[资产声明](../LICENSE-NOTICE.md)。

The native action face and bevel use the same eight cubic segments. The bevel is the space between the face contour and its one-CSS-pixel inset counterpart. Native keyboard focus stays on the control.

A native action paints a specular spot, directional shoulder and lower bounce on its face. Its rim uses the same light direction. The cubic contact transition shifts the light between rest, hover or focus, and press while preserving the hit geometry. Reduced motion resolves the same poses directly. The showcase mobile menu uses a shared outer contour for the blurred face and a 1 px inset rim to protect label readability.

Native navigation and actions use a shared light response, including Language on the homepage. Each surface retains its role-specific fill and target size. The navigation bevel uses the same cubic corner coefficients on its face and both rim contours.
