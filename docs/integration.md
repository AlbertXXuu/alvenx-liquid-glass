# 移植指南

本包将 v6 小样的组件与设计规则抽取成独立项目；不携带完整 Agent 业务、对话历史或主页面导航。当前目标是 React 19、TypeScript 与 Vite。消费项目能运行，并不代表它的背景、字体、浏览器和长文本已经视觉验收。

## 选定版本并安装

本分支记录稳定库 `v1.4.1`。复现首页轻触回弹，请固定到 [ui-explore-spring-20261216](https://github.com/AlbertXXuu/alvenx-liquid-glass/tree/ui-explore-spring-20261216)，对应组件包 `1.5.0-agent.20`。复现现行展示页的菜单、iPhone 视口边缘、透明 AX 标签图标、文字透镜与玻璃分合，请固定到 [ui-menu-legibility-20261223](https://github.com/AlbertXXuu/alvenx-liquid-glass/tree/ui-menu-legibility-20261223)，组件包为 `1.5.0-agent.25`。具体下载、构建和校验步骤见 [README](../README.md)。在 React 19 宿主中安装所选发行的 `.tgz`。自行构建时，从同一标签运行 `npm ci`、`npm run build`、`npm run pack:kit`，组件包位于 `releases/`，网页预览位于 `site-dist/`。

菜单的阅读底色由 `showcase/mobile-review/review.css` 中的 `--lab-menu-fill` 和 `localization.css` 共用。支持带 WebKit 前缀的背景滤镜或缺少标准背景滤镜时，菜单在原高光下使用蓝白到淡紫的渐变。复核时将 Source and setup 滚到菜单后方，打开导航和语言选项，检查正文透色及焦点。

展示页的视口适配在标签源码的 `index.html`、`mobile-review.html` 与 `showcase/mobile-review/review.css`。iPhone 上的两个固定实色元素直接挂在 body 下，按安全区取高度，至少 12 CSS px。顶部渐变在玻璃后方衔接，底部渐隐避开页脚操作。页面沿用原生滚动与下拉刷新。移植时，可参考 [WebKit 的取色条件](https://github.com/WebKit/WebKit/blob/77f8a2bc5a964cb740a0b27dcb2c757b0861a0c1/Source/WebCore/page/LocalFrameView.cpp#L2455-L2469) 和[渐隐示例](https://joshpuckett.me/seamless-mobile-safari/square/faded)（2026-12-23 查阅）。在真实 iPhone Safari 上检查收起和展开工具栏、转屏与下拉刷新时的系统区域。

## 包入口与生命周期

实际公开入口为 `@alvenx/liquid-glass`，样式为 `@alvenx/liquid-glass/styles.css`；可选本地字体入口为 `@alvenx/liquid-glass/fonts.css`。根容器使用 `.alvenx-design`，避免全局覆盖宿主页面。当前导出、类型和资源路径已经过独立消费项目的安装、构建及浏览器检查，实际签名可查看随包 `dist/index.d.ts`。

| 导出 | 用途与宿主责任 |
| --- | --- |
| `VolumeBuddingLink` | 玻璃球与展开链接，共享时钟、组件样式和首次加载脚本见 [入口接入说明](budding-volume.md) |
| `LiquidControl` | 通用 button／field／circle／thumb 光学外壳；宿主提供 id、clock、children、尺寸与实际业务行为 |
| `MenuToggle` | 官网同款双横线导航按钮，44×44 px，展开变为关闭图标；提供 expanded、controls 与原生事件，详见 [导航规范](navigation.md) |
| `GlassSlider` | 连续拖动、B 端部反馈与参数数字输入；提供 value、min、max、step、onChange；可选 locale 默认 en，不能只绑定展示数字 |
| `GlassSwitch` | checked／onChange 受控开关，中点即时状态、点击／键盘连续切换 |
| `GlassNumber` | 直接数值编辑；使用同一精度、draft、IME、校验与 Reset 规则；可选 locale 为 en／zh-CN |
| `GlassClock` | 共享指针／动画时钟，拥有销毁生命周期；保留 `PreviewClock` 兼容别名 |
| `DEFAULT_SETTINGS`、`PARAMETER_ROWS` | 已确认基线设置及标签、范围、键盘步长、精度，不复制出第二份分叉配置 |
| `SETTINGS_KEY`、`readSettings(storageKey?)` | 默认存储 key 与读取归界；新产品应选自己的 key |
| `useGlassSettings({ storageKey?, optics?, maxFps? })` | 返回 clock、settings、setSettings、updateSettings、reset、reduced、systemReduced，管理设置与时钟生命周期；optics 默认为 auto，计算频率预算默认 60 次/秒 |
| `VolumeStage` | 大母体／膜颈／内容腔展示，接收 clock、settings、children、className、ariaLabel、可选 autoPlay／onPlayingChange／renderBudget；ref 提供 `replay()` |
| `ControlledScene`／`ControlledSource` | R3 实验性受控 SVG 场景；背景与镜内共用同一源，仅对显式登记内容折射，见下文 |
| `resolveGlassOptics`／`GlassOpticsMode` | auto／svg／native／flat 渲染策略，具体能力和验证边界见兼容文档 |
| `endpointGeometry`、`contourShape`、`shellPath` | 未舍入端部关系与 C2 轮廓的移植入口；几何类型也随包导出 |

优先使用 `useGlassSettings`，不要在 render 里不断 new clock。手动管理 `GlassClock` 时，要在卸载释放 listener、动画订阅和时钟；同一场景不要为每个按钮各起一个独立循环。DOM／WebGL 对象只能在客户端创建，SSR 使用客户端边界或动态导入，不承诺服务端直接执行这些组件。

1.1.0 默认按可见性和活动状态计算。宿主移动布局而没有 resize／scroll 时调用 `clock.invalidateLayout()`；自定义拖动壳可传 `interaction.position` token。`VolumeStage renderBudget={{ maxPixels: 1_000_000, maxDpr: 1.5 }}` 可以限制画布成本，不缩小 DOM 正文。详见 [运行时约定](runtime-quality.md)。`useGlassSettings({ optics: 'native' })` 可显式采用兼容背景模糊；这不是同等折射，见 [兼容渲染](compatibility.md)。

同一 document 中 `GlassSlider`／`GlassNumber` 的 `id` 必须唯一，字段、label、range 和帮助文本依靠它关联；内部 SVG 的 `useId` 并不能替外部字段去重。多个场景使用命名空间 id，例如 `editor:refractionLevel`，并传 `precision={row.precision}`，避免非标准 id 的精度回退到 2 位。`value/min/max` 必须有限，`min < max`，键盘 `step` 必须为有限正数。范围变化会重新计算进度，结束旧拖动事务，并在缩小范围时归正和回调合法值。

`VolumeStage` 自带 `.stage-scroll` 和 `.foreground`，直接把正文 children 传入，不要再外包同名容器。集成式布局的正文在出芽进度超过 `.92` 后揭示；窄屏 overview 的独立正文面板始终保留。`onPlayingChange` 可用于显示 Budding… 与禁用重放按钮。

`autoPlay` 默认 `false`，原有宿主仍直接呈现完整形体。显式传入 `autoPlay` 后，在形体首次进入视口且文档位于前台时自动播放一次；离屏或切到后台会暂停这次介绍，返回后接续，完成后再次滚入不会重复播放。React StrictMode 的 effect 回放也不会重播。`settings.ambient` 只控制环境动效，不取消这一次出芽。系统或用户的 reduced motion 优先，直接展示完整形体；渲染不可用时保留静态形体与可读正文。`ref.replay()` 仍可手动启动后续播放，在 reduced motion 或渲染不可用时不启动动画。

1.3.2 的有限出芽进度改用 `performance.now()` 计量的有效播放时间，每个完整周期为 3000ms。自动介绍暂停时重置时间锚点，隐藏期间不累计进度；物理形变仍使用时钟限制后的 delta，避免低帧率下物理积分失稳。这个约定替代旧版“3000ms 模拟时间”的说法，避免低频帧交付让介绍异常拖长。完成画面仍只能在下一次实际帧交付时显示；3000ms 是进度时间契约，不是所有设备的帧率或呈现延迟保证。离屏不提交 GPU 绘制，自动介绍暂停时也不维持出芽更新循环；手动 replay 的既有离屏生命周期继续保留。

`GlassSlider` 与 `GlassNumber` 的可选 `locale="zh-CN"` 会本地化数值字段的无障碍名称、范围／精度帮助、归界／四舍五入／恢复、取消编辑和粘贴限制提示。默认 `locale="en"`，不自动读取 `document.lang` 或浏览器语言；标签 `label` 仍由宿主翻译。语言选择不改变有限数校验、小数精度、数值范围、连续指针输入或数字解析约定，也不会把小数点改成另一种分隔符。`GlassSlider` 会把自己的 locale 传给内部 `GlassNumber`。

## 组合示例

下面使用已导出的 API 组合场景；宿主自行提供业务行为，默认业务文案为英文。是否在自己的产品启用首次出芽由宿主决定，示例显式开启。

```tsx
import { useRef } from 'react';
import {
  GlassSwitch,
  LiquidControl,
  VolumeStage,
  useGlassSettings,
} from '@alvenx/liquid-glass';
import '@alvenx/liquid-glass/styles.css';
import '@alvenx/liquid-glass/fonts.css';

export function MaterialScene() {
  const stage = useRef<{ replay(): void }>(null);
  const { clock, settings, updateSettings, reduced } = useGlassSettings({
    storageKey: 'my-product:material:v1',
  });

  return (
    <main className="alvenx-design">
      <VolumeStage
        ref={stage}
        clock={clock}
        settings={settings}
        autoPlay
        ariaLabel="Organic glass material demonstration"
      >
        <p>Start with a clear thought.</p>
      </VolumeStage>
      <GlassSwitch
        id="background-motion"
        label="Background motion"
        checked={settings.ambient}
        clock={clock}
        onChange={(ambient) => updateSettings({ ambient })}
      />
      <LiquidControl id="replay" className="example-replay" clock={clock} onClick={() => stage.current?.replay()}>
        {reduced ? 'Show shape' : 'Replay growth'}
      </LiquidControl>
    </main>
  );
}
```

```css
.alvenx-design .example-replay { width: 196px; height: 48px; }
```

宿主需要给外壳明确尺寸并安排 DOM 内容安全区；组件不会替任意长文计算完整阅读布局。真实 backdrop 要有可采样背景；全白背景下折射差异较弱不能直接归为功能失效，也不能靠加白边冒充折射。

## 显式语言选择与导航

默认导航文案为英文，用户主动选择中文后才切换。通用移动导航使用已导出的 `MenuToggle`；按钮外观、原生语义、44px 命中、关闭与焦点契约见 [导航规范](navigation.md)。语言选择是独立控件，不能用导航按钮兼任语言切换，也不通过浏览器语言自动改变入口。

当前展示页的 `showcase/mobile-review/localization.tsx` 提供页面专用的 `useShowcaseLanguage`、文案目录和 `LanguageControl`；它们不属于 npm 包的组件导出。下面是仓库内展示页的接线方式，消费项目应接到自己的语言管理层，并将明确选择传给数值控件：

```tsx
import { GlassSlider, useGlassSettings } from '../../src';
import { LanguageControl, useShowcaseLanguage } from './localization';

export function BilingualMaterialControls() {
  const { language, languageStatus, setLanguage, t } = useShowcaseLanguage();
  const { clock, settings, updateSettings } = useGlassSettings({
    storageKey: 'example-project:material:v1',
  });
  return <section className="alvenx-design">
    <LanguageControl
      language={language}
      onLanguageChange={setLanguage}
      busy={languageStatus === 'loading'}
      error={languageStatus === 'error'}
    />
    <GlassSlider
      id="bilingual:interactionStrength"
      label={t('Interaction strength')}
      locale={language}
      min={0} max={4} step={0.1} precision={1} unit="×"
      value={settings.interactionStrength}
      clock={clock}
      onChange={interactionStrength => updateSettings({ interactionStrength })}
    />
  </section>;
}
```

展示页的语言偏好独立保存在 `alvenx-showcase-language-v1`，不会覆盖材质设置。切换中文前按完整中文目录去重后的实际字形准备 MiSans 400／500；就绪后在同一布局阶段更新文案、`document.lang` 与中文排版。缓存只保留这一项字体准备 Promise，不预载整套中文字体；旧异步选择不能覆盖后来的选择。已保存的中文在冷启动时先保留稳定英文，字体就绪后切换；失败时保留原语言并允许重试，存储受限时选择仍可使用。中文采用 MiSans、适合中文的正常字距及行高；拉丁文保留 Instrument Sans，原生文字仍位于滤镜外。改变语言后的长标签和中文段落也须重新检查布局，不能仅以翻译函数通过类型检查代替视觉验收。

## 调整颜色与文字

`tokens.json` 是当前设计值与契约校验的记录，不会自动驱动运行时。局部外观通过 `styles/glass.css` 中的 CSS 变量调整；在样式导入之后，使用更具体的宿主 class：

```css
.my-product.alvenx-design {
  --ax-text: #293451;
  --ax-background: #F0F2FB;
  --ax-progress-start: #809FE6;
  --ax-progress-end: #A092D8;
  --ax-glass-fill: #F0F2FF;
}
```

| CSS 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `--ax-font-family` | `"Instrument Sans", MiSans, sans-serif` | DOM 字体栈 |
| `--ax-text`／`--ax-content` | `#293451`／`#34405E` | 外层文字／内容腔文字 |
| `--ax-label`／`--ax-value` | `#6E7A9A`／`#53648F` | 标签／数字 |
| `--ax-background`／`--ax-stage-background` | `#F0F2FB`／`#E6E9FA` | 宿主底色／舞台底色 |
| `--ax-track-start`／`--ax-track-end` | `#CBD6ED`／`#D3CFE8` | 未完成轨道渐变 |
| `--ax-progress-start`／`--ax-progress-end` | `#809FE6`／`#A092D8` | 进度与开关渐变 |
| `--ax-focus`／`--ax-selection` | `#6F82BB`／`#929BCD` | 同轮廓焦点／选择边缘 |
| `--ax-glass-fill` | `#F0F2FF` | 小控件玻璃底色 |
| `--ax-edge-dark`／`--ax-shadow` | `#7184B0`／`#59699C` | 小控件暗边／接触阴影 |

七项共享材质参数由 `useGlassSettings` 实时驱动大小形体。CSS 变量不自动重写大体积的过程环境调色，也不替换镜面色的计算公式；如需更换这部分，修改 `src/volume-renderer.js` 的环境／光照颜色常量及 `LiquidControl.tsx` 的 mirror tint 计算，并重新核对材质、文字和对比。改变字体、控件尺寸或 fullness 后要重新检查文字安全区与 B 端部曲率关系。

## 品牌与资产替换

AlvenX 模式复用正式 wordmark／AX 资产和 Instrument Sans／MiSans，不重绘标志。新品牌接入时应明确替换字标、图标、字体配置、正文色和环境调色 token，并验证字宽、行高与光学对比；不能仅换 logo 就假定阅读和形体仍适配。此交付默认仍为蓝紫、无绿色。

字体复制以 `assets/fonts/` 的完整交付为准，保留 Instrument Sans OFL 与 MiSans 的独立许可／NOTICE／manifest。MiSans 的 CSS、unicode-range 和字体二进制需匹配；可按部署路径改 URL，不自行重做子集或转换文件。`fonts.css` 为可选项，已有宿主字体加载时避免重复请求。不要预加载整套中文字体。

自定义存储 key，避免跨产品偏好互相污染；若确有迁移，显式读取旧 key、校验已保存有限值，不通过新默认覆盖旧偏好。存储受限时保持控件可用，并由宿主选择是否告知用户保存状态。

## 没有 React 的项目

可以将当前轮廓、端部曲率推导、法线／位移图和状态转换作为移植参考；这不等于 Vue、原生 iOS、macOS 或其他 GUI 中即插即用。需要另写事件／焦点／生命周期适配，以及对应平台的 backdrop、裁剪和文本层实现。

优先移植一个 slider／switch 对和一个内容腔，验证局部密切圆关系、连续拖动、release／regrab、键盘与文本，再扩大。不要先重写整套框架，也不要声称 shader 与某平台原生材质等效。

## 消费项目验证

2026-10-19 R2 未验收预览增加 `VolumeStage` 的可选 `responsive` 与 `studioMotion`，两者默认 `false`。此前将形体旋转为纵向的 R1 已被所有者否决，记录保存在 [审查目录](reviews/2026-10-19/README.md)。R2 的形体在所有宽度均使用原始 1000×560 横向几何与统一缩放，不旋转母体、连接或内容腔。

`responsive` 按实际舞台容器宽度暴露 `data-layout`：小于 600 CSS px 为 `overview`，600–899 为 `compact-integrated`，900 及以上为 `wide-integrated`。同一份 `.foreground` DOM 始终位于 `.stage` 后，作为 `.stage-scroll` 的直接子元素。两种集成布局将它定位到内容腔；概览布局在完整横向形体下方用正常字号展示内容。宿主可以沿用或覆盖 `styles.css` 中的布局规则，但不应通过重新挂载输入框切换布局。当前 showcase 的卡片、输入及文本安全边距属于展示组合，不能自动适配任意长文。宿主应测试断点、字体、实际文案、草稿和焦点保留。

`studioMotion` 使用同一共享时钟缓慢旋转蓝紫环境与光源，遵守背景动效和减少动态设置，不旋转 DOM 文字。关闭它保留已接受的固定光照角度。这两个选项属于独立审查小样，不改变 v6 接受基线，也不表示 Safari 已获得任意 DOM 背景折射。正式采用前需完成所有者视觉和实机验收。

在消费项目里检查 CSS 作用域、资源路径、实际字体、background/filter 支持、resize、scroll、卸载和多个实例。用短文及中英长文检验安全区，至少覆盖默认、最大强度、减少动效、数值非法输入、Reset 竞态和保存值恢复。

既有桌面 Chromium 证据可作为回归参照，不能替代新宿主的运行结果。尚未验证的平台需记录限制；未确认支持时保留清晰 DOM 与可操作状态，不把功能不可用静默伪装成同等材质。

## R3 受控场景折射与触摸所有权（待所有者实机验收）

`ControlledScene` 将 `paint({width,height})` 返回的 SVG 内容同时用于可见背景与镜内 `SourceGraphic`。它使用普通 SVG 位移过滤器，不依赖 Safari 尚未验证的 `backdrop-filter: url(...)`。源文字、路径、进度值可由 React 状态更新；镜内引用同一个源节点，不通过截图、克隆任意 DOM 或画一张假折射图片。`paint` 应提供完整背景；透明区域不会自动采集网页。每个场景应使用 `useId` 等方式给渐变、pattern 和其他 SVG 引用分配唯一 id。

```tsx
<ControlledScene
  className="sample-scene"
  paint={({width,height}) => <>
    <rect width={width} height={height} fill="#DCE2FA" />
    <path d="M0 80H500" stroke="#8C8BD3" strokeWidth="12" />
  </>}
>
  <LiquidControl id="sample-lens" clock={clock} className="sample-lens">
    Explore
  </LiquidControl>
</ControlledScene>
```

宿主给 `.sample-scene` 明确尺寸和 `position:relative`，给 `.sample-lens` 安排尺寸、位置。表单文字、标签和业务内容仍作为原生 DOM children 位于滤镜外。`ControlledSource` 是已有容器的低层版本，通过 `container` ref 登记该容器的 SVG 源。避免把完全不同的 React renderer/root 混用而产生重复 SVG id；多个独立 root 需要各自的 `identifierPrefix`。

`GlassSlider` 和 `GlassSwitch` 可传 `controlledRefraction`，让轨道按当前实际端点、进度和蓝紫 CSS 变量登记为 SVG 源。默认 `false`，现有宿主不自动切换渲染路径。登记轨道的底色采用 `--ax-background`，应与宿主底色一致；复杂背景需自行登记完整源，而不是期待这个局部轨道包含场景外的任意元素。`optics="flat"` 仍明确关闭采样，`optics="native"` 保留原生背景模糊兼容模式；auto／svg 在就绪的登记场景内使用 `data-optical-mode="scene"`。该场景模式是显式组合能力，不表示所有 Safari 网页获得了任意 DOM 折射。

场景模式按输入方式提交法线 PNG，保留同一法线算法、分辨率和材质参数；轮廓、裁剪、边缘和法线图作为完整帧共同提交。鼠标与空闲准备采用异步编码，每控件保留一个活动请求及一个最新待处理帧，全局最多两项原生编码。手指按住及松手形变收敛期间保留原同步路径，因为本地 Chromium 的待决触摸会延后原生 PNG／FileReader 回调，首个全异步方案出现超过 100ms 的画面延迟而被自检否决。输入方式变化和离屏会使旧队列失效，迟到结果不能覆盖新画面。指针值和宿主平移不等待 PNG，镜内源坐标在布局阶段重新对齐。异步工作仍可能延后一帧视觉交付，不能仅凭减少同步编码就宣称零卡顿；具体测量与限制记录在 R3 审查资料。未登记的原有 SVG 背景路径继续使用既有同步接口。

`VolumeStage` 的单指命中区域现在沿当前可见轮廓裁剪。触摸从形体内开始时，两个方向均保留形变交互，拖出轮廓仍保持本次捕获；从背景开始时保持原生滚页，之后划入形体不会抢夺滚动。浏览器在接触开始前决定 `touch-action`，因此不能到 `pointerdown` 后才改样式决定纵向交互。R3 示例的腔内装饰标题透传给形体；宿主自己的输入框、链接和按钮仍应保留独立语义与命中，不能将整个前景统一禁用。系统减少动态设置仍优先。


## 展示页组合约定（2026-10-19）

大形体、环境动效开关和材质参数应放在同一个文档区域。Surface parameters 只展开下方参数；不固定预览、不修改形体尺寸、不压缩标题或隐藏说明，整个区域随页面正常滚动。这是所有者对当前展示页的明确修正，替代 1.2.1 的编辑时停靠行为。共享设置仍即时应用于同一个形体和控件，业务项目可以根据自己的布局复用组件。

Ask anything 是本地演示彩蛋，不会发送网络请求：非空普通内容回复 `Good question… but I don’t understand.`；去除首尾空格后不区分大小写的完整 `fluency` 回复 `<3`。空内容保留原有输入提示；编辑后清除旧回复。回复由 React 原生文本渲染，不能解释为 HTML。


## 连续出芽入口（1.3.0）

```tsx
import { BuddingLink, useGlassSettings } from '@alvenx/liquid-glass';
import '@alvenx/liquid-glass/styles.css';
function Entry() {
  const {clock} = useGlassSettings({storageKey:'my-material'});
  return <div className="alvenx-design" style={{display:'flex',alignItems:'center',gap:24}}>
    <BuddingLink id="my-entry" clock={clock} href="/ui/" label="explore me!" />
    <a href="https://github.com/">GitHub</a>
  </div>;
}
```

组件初始只有母球，第一次激活原生按钮开始向右生长，第二次激活腔内原生链接进入目标。几何采用已有大形体的母体、软连接与腔体距离场，并转成周期三次 B 样条；真正的背景光学沿用 `LiquidControl`，不将大画布的模拟环境当成任意网页背景。`diameter` 默认为54；宿主可以用作用域内的 `--ax-bud-diameter:44` 调整母球。高度预留为 `1.4D+12px`，避免生长过程中 CTA 行上下跳动。宽度由当前轮廓右界决定，不能用 transform:scale 代替实际布局宽度。

宿主须留出最终腔体和相邻链接的空间。官网在≤640px时预先把出芽入口与GitHub放在下一行，保持两者在整个生长过程不换行。文字由原生 DOM 渲染，位于光学层之上；生长未完成时链接暂时 inert，系统减少动态设置立即显示完成态。静止与离屏沿用共享时钟的休眠和缓存。默认控件不传 `contour`，原有几何和材质路径保持不变。

高级轮廓组合可传 `LiquidControl.contour(frame)`，返回与宿主 CSS 像素坐标一致的闭合路径。该路径统一用于法线、背景、裁切、焦点、边光和命中；输入的近场与按压状态应保留安全内边距。不要用两块独立玻璃或额外有色连接片拼出连续材料。

BuddingLink 的组件直径（prop 和 CSS 覆盖）统一限制为44–96px，非有限 prop 回到54px；44px母球使用14px链接字号，其余为15px。标签应采用类似 explore me! 的短文案；任意长度文本不在自动适配契约内。geometry 纯函数的数值测试范围不等于组件的可读尺寸支持范围。
