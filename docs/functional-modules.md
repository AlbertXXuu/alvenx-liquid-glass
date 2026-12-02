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

原生页面从同一个版本提供头部字标与样式，在外层使用 `.ax-glass-system`。页头带 `class="ax-product-header ax-glass-chrome" data-ax-header-optics`，导航链接使用 `.ax-glass-nav-item` 与内层 `.ax-glass-nav-label`。品牌字标为 `type="button" data-alvenx-home`，读写页面状态仍由各项目负责。调用 `mountNativeGlass(document)` 后，鼠标悬停增强会采样当前导航字形。使用原生 `<details>` 作为页头语言或其他有字披露控件时，在 `<summary class="ax-glass-nav-item">` 上增加 `data-ax-header-disclosure`，文字继续使用 `.ax-glass-nav-label`，透射与相邻导航共用绘制流程；组件卸载时调用返回的清理函数。CSS 管理按下、悬停、焦点和方向光。

同源玻璃边缘使用 `glass-controls.css` 的轮廓与光场。只用于装饰的体积面用 `.ax-glass-surface`，大展示卡选择 `data-ax-glass-profile="room"`，内容面选择 `panel`，小型入口在原有 `.ax-glass-action` 上选择 `tile`。三种配方的圆角按用途取值，均以每角两段三次 Bézier 绘制面和同形内外光边。`tile` 的悬停和按下只改变光照，保留命中区域。

#### 圆角与亮边参数

- `room` 使用定宽高的装饰层。令 s 为可见层宽和高的较小值，取 r = clamp(30px, 0.10s, 64px)。窄屏的下限保持曲肩可见。宿主内容继续负责测量和布局。
- `tile` 使用声明的命中高度 h。取 r = 0.44h。52 CSS px 对应 22.88 px，44 CSS px 对应 19.36 px。`--ax-glass-tile-size` 设置高度。
- `panel` 的内容高度随文字变化，使用视口宽 w。取 r = clamp(26px, 0.033w, 42px)。检查 2r 小于控件短边，避免曲线交叠。
- 归一化角由两段三次曲线组成。以水平切点为原点，第一段控制点为 (0,0)、(.04,0)、(.52,0)、(.76,.24)，第二段为 (.76,.24)、(1,.48)、(1,.96)、(1,1)。各点乘以 r 后旋转或镜像到四角。两段在对角接点的一阶和二阶导数相等，直边过渡处曲率为零。
- 亮边由同一外廓减去内缩 1 CSS px 的同形内廓得到。大面方向高光用 39% 白光峰值，向背光一侧渐隐至 9% 的靛色分量，叠加范围更宽的局部径向光。小入口的方向光和局部亮斑共用同一光场，局部白光分量随指针由约 28% 过渡到约 55%。数字为输入 alpha，最终像素取决于底色与合成。
- 用 1× 和 2× 核对曲线肩部、边缘厚度与命中区。普通文字按 WCAG 相对亮度核对 4.5:1。启用减少动态时使用同样的轮廓与焦点指示，光场保持静止。支持 `shape()` 的浏览器按 [CSS Shapes](https://www.w3.org/TR/css-shapes-1/#funcdef-basic-shape-shape) 绘制三次路径。
减少动态、强制颜色和 WebGL 不可用时仍保留原生导航。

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

## Apple 浏览器输入适配

- 从实际 `PointerEvent.pointerType` 判断来自手指还是指针。触摸开始时清理页头悬停折射，玻璃继续提供按下、焦点与已展开反馈。指针恢复活动后即时恢复悬停。相同 iPad 窗口可以交替使用这两种输入。
- 横屏和分屏的弹出内容用自己的滚动区并受到可见视口约束。首页和菜单采用 CSS 安全区，大拇指能到达实际操作。保留浏览器缩放和原生文本选择。
- 主要操作可用手指点按或拖动。装饰层不接收手势。需要移动的玻璃区域只在实际命中处接管相应手势，周围正常滚动和双指缩放。
- Playwright WebKit 的设备配置用来验证几何、输入事件和阅读顺序。Safari 的系统栏、软键盘以及触控板手感需要实机验证。

依据 [WebKit 的 iPadOS Pointer Events](https://webkit.org/blog/10247/new-webkit-features-in-safari-13-1/) 和 [Apple 手势设计指南](https://developer.apple.com/design/human-interface-guidelines/gestures)。
