import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import './localization.css';

export type ShowcaseLanguage = 'en' | 'zh-CN';
const LANGUAGE_COOKIE = 'alvenx-locale';
const SHOWCASE_METADATA = {
  en: {
    title: 'AlvenX Liquid Glass',
    description: 'Interactive glass components, editable text, and the AlvenX design record.',
    imageAlt: 'A blue-violet glass volume with a round pearl and a joined chamber.',
    locale: 'en_US',
  },
  'zh-CN': {
    title: 'AlvenX 液态玻璃',
    description: '玻璃组件交互、原生文本编辑与 AlvenX 设计档案。',
    imageAlt: '蓝紫色玻璃形体由一颗圆珠和相连的内容舱组成。',
    locale: 'zh_CN',
  },
};

/** English copy is the lookup key, so source copy stays readable at its use site.
 * Language selection belongs to the showcase, independently of material settings.
 * Deliberately do not infer language from the browser or the operating system. */
export const SHOWCASE_CHINESE_COPY: Readonly<Record<string, string>> = {
  'Glass volume':'玻璃体积',
  'Message input':'消息输入',
  'Text panels':'文本面板',
  'Design principles':'设计原则',
  'Continuous contour':'连续轮廓',
  'Edge lighting':'边缘光',
  'Drag and release':'拖动与松手',
  'Native typography':'原生排版',
  'Source and setup':'源码与运行',
  'Reusable modules':'可复用模块',
  'Input diagnostics':'输入诊断',
  '(Simplified Chinese)':'（简体中文）',
  '(English)':'（英文）',
  'System':'遵循系统设置',
  'Static pearl fallback · WebGL unavailable':'WebGL 不可用，已显示静态珠体',
  'Good question… but I don’t understand.':'问得好……不过我没听懂。',
  'Drag the lens across the sample text to see which letters shift. Text outside the lens stays in its original position.':'在示例文字上拖动透镜，观察哪些字形发生位移。透镜外的文字保持原位。',
  'Adjust Refraction level under Surface parameters. Setting it to zero leaves the outline and the lighting in place.':'在材质参数中调节折射强度。将它设为零时，轮廓和光照保持可见。',
  'The reading panel scrolls independently of the page. The edge fades when there is more text in that direction.':'阅读面板独立于页面滚动。边缘渐隐表示该方向还有内容。',
  'Buttons and sliders keep their labels in the document. You can move focus with Tab and operate a slider with the arrow keys.':'按钮和滑条的标签保留在文档中。按 Tab 移动焦点，方向键可操作滑条。',
  'Touch the pearl and drag it to see how the form stretches. Lift your finger to release it, or swipe beside it to scroll.':'触摸并拖动珠体，观察形体如何拉伸。抬起手指可松开，在珠体旁边滑动可滚动页面。',
  'Turn on Reduced motion to make a new gesture settle without the animated transition. The controls remain usable by keyboard.':'开启减弱动态效果后，手势结束时直接归位。控件仍可用键盘操作。',
  'English uses Instrument Sans. Simplified Chinese uses MiSans. In editable samples, selection and the caret remain native.':'英文使用 Instrument Sans，简体中文使用 MiSans。可编辑示例保留原生选区与光标。',
  'The design record contains geometry, rendering and browser measurements. Its evidence links open the corresponding source or capture.':'设计档案收录几何、渲染与浏览器测量结果。证据链接打开对应源码或截图。',
  'Published source':'已发布的源码',
  'Design record':'设计档案',
  'Fixed source and release':'固定源码与发布记录',
  'Reproduction evidence':'复现证据',
  'Shared light on the input and send button':'输入框与发送键的共用高光',
  'Chamber on desktop':'桌面玻璃舱',
  'Chamber on a narrow screen':'窄屏玻璃舱',
  'Responsive menu':'响应式菜单',
  'Show background grid':'显示背景网格',
  'Multiline editor':'多行编辑器',
  'Reading panel':'阅读面板',
  'Room to read.':'自在阅读。',
  'End of the reading sample.':'阅读示例结束。',
  'A broad, quiet surface leaves room for your words. The background bends near the rounded edge while native text stays clear and editable.':'宽阔而安静的表面，为文字留出空间。背景在圆润边缘附近弯折，原生文字始终清晰，可以正常选择和编辑。',
  'Local validation':'本地验证版本',
  'Choose language': '选择语言',
  'Language': '语言',
  'Showcase language': '展示页语言',
  'Skip to the experience': '跳转到交互演示',
  'AlvenX — Back to top': 'AlvenX — 返回顶部',
  'Navigation menu': '导航菜单',
  'Menu': '菜单',
  'Showcase': '展示页导航',
  'Experience': '体验',
  'Components': '组件',
  'Design': '设计',
  'Code': '代码',
  'GitHub (opens in a new tab)': 'GitHub（在新标签页打开）',
  'ALVENX LIQUID GLASS · INTERACTIVE DESIGN SYSTEM': 'ALVENX 液态玻璃 · 交互设计系统',
  'ALVENX LIQUID GLASS': 'ALVENX 液态玻璃',
  'Liquid Glass': '液态玻璃',
  'Touch the form to shape it. Swipe the surrounding space to scroll. Explore live refraction with your finger or trackpad.': '触摸并拖动形体，感受实时折射；在周围空白处滑动即可滚动页面。',
  'Touch to shape. Swipe outside to scroll.': '触摸形体，随手塑形；在空白处滑动，即可滚动。',
  'Touch the form. Swipe outside to scroll.': '触摸形体即可互动；在空白处滑动即可滚动。',
  'Touch the pearl. Scroll around it.': '触摸珠体即可互动，在周围滑动即可滚动。',
  'Touch to shape it. Swipe outside to scroll.': '触摸形体，随手塑形；在空白处滑动，即可滚动。',
  'Explore the material': '体验玻璃材质',
  'PUBLIC DESIGN PREVIEW': '公开设计预览',
  'Public design preview': '公开设计预览',
  'A continuous form.': '连续的形体。',
  '01 / A CONTINUOUS FORM': '01 / 连续的形体',
  'Hold the form.': '按住形体，',
  'Move in any direction.': '向任意方向拖动。',
  'Hold the form. Move in any direction.': '按住形体，向任意方向拖动。',
  'Hold. Pull. Let go.': '按住，拖动，松开。',
  'Budding…': '正在生长…',
  'Play slow budding': '播放缓慢生长',
  'Replay slow budding': '重播缓慢生长',
  'Touch the pearl form; swipe its surrounding background to scroll': '触摸珠体即可互动；滑动周围背景即可滚动页面',
  'Interactive preview': '交互预览',
  'On the pearl: pull, hold, release.': '在珠体上：拖动、按住、松开。',
  'Outside the pearl: scroll freely.': '在珠体外：自由滚动页面。',
  'Try the glass': '体验玻璃',
  'Toggle explore link': '展开或收起体验入口',
  'explore me!': '探索玻璃',
  'Background motion': '背景动效',
  'Reduced motion': '减弱动态效果',
  'Surface parameters': '材质参数',
  'Reset defaults': '恢复默认',
  'Interaction strength': '交互强度',
  'Specular opacity': '高光不透明度',
  'Specular saturation': '高光饱和度',
  'Refraction level': '折射强度',
  'Blur level': '模糊程度',
  'Progressive blur': '渐进模糊',
  'Glass background opacity': '玻璃底色不透明度',
  '02 / LOOK THROUGH IT': '02 / 透过玻璃',
  'A source. A lens.': '同一画面，一枚透镜。',
  'Real displacement.': '真实折射位移。',
  'Drag the lens over the letters or the line. The scene is shared by the background and the glass.': '把透镜拖过文字或进度条。背景与玻璃内部取自同一幅实时画面。',
  'A clear view. A living edge.': '视野清晰，边缘灵动。',
  'Light & form': '光与形',
  'Drag the refractive lens, or use arrow keys': '拖动折射透镜，或使用方向键移动',
  'Edit sample text': '编辑示例文字',
  'Progress': '进度',
  'Continuous switch': '连续交互开关',
  'On': '开启',
  'Off': '关闭',
  'Sample text': '示例文字',
  'Text refraction': '文字折射',
  'The sample font could not load. Your text is kept; edit to retry.': '示例字体未能载入，输入内容已保留。继续编辑即可重试。',
  'Preparing sample typography…': '正在准备示例字体…',
  'Finish choosing your text to update the sample.': '完成输入法选字后，示例会自动更新。',
  'Up to {limit} characters.': '最多输入 {limit} 个字符。',
  'Change the word or line. Their refracted pixels update inside the lens. Text outside it stays untouched.': '修改文字或进度，透镜内的折射画面会实时更新，外部文字保持原样。',
  'Write a message before sending.': '输入内容后再发送。',
  'Preview message': '体验消息输入',
  'Ask anything…': '随便问点什么…',
  'Send preview message': '发送体验消息',
  'Full volume': '饱满的体积',
  'A mother form, a soft connection and an expanding chamber share one continuous contour.': '从母体，经柔软的连接，到逐渐展开的内容空间，始终保持一条连续的轮廓。',
  'Light at the edge': '光沿边缘流动',
  'Blue, indigo and violet give the material depth. Edge light follows its living contour.': '蓝、靛与紫赋予材质层次，边缘的光随轮廓自然流动。',
  'Motion with memory': '延续手势的动态',
  'Continuous gestures, bounded resistance and a return after release preserve the movement of your hand.': '连续跟随手势，以适度阻力回应拖动，松手后自然回弹，让动作保留余韵。',
  'Text stays text': '文字保持本真',
  'Instrument Sans and MiSans stay readable. Native editing preserves the caret and selection.': 'Instrument Sans 和 MiSans 保持清晰。原生编辑保留光标与选区。',
  'Room for a new idea.': '给新想法一点空间。',
  'Space for an idea to grow.': '给想法一个慢慢生长的空间。',
  'Instrument Sans / MiSans · Native, selectable text': 'Instrument Sans / MiSans · 原生文字，可自由选择',
  'Explore the source': '查看源代码',
  'React components, continuous geometry, scoped styles and editable material parameters. Source is public for inspection; reuse requires permission under the reserved-rights notice.': '基于 React 组件、连续几何、局部样式与可编辑的材质参数。代码公开供查阅，复用须按保留权利声明获得许可。',
  'Run the showcase locally': '在本地运行展示页',
  'Design language': '设计语言',
  'Integration guide': '集成指南',
  'Browser support': '浏览器支持',
  'Credits & licenses': '致谢与许可',
  'Large forms use a 2.5D lighting environment. The interactive specimens refract a shared SVG scene, including its live text and progress. Arbitrary page capture is not provided. Physical iPhone and iPad validation continues with device feedback.': '大形体采用 2.5D 光照环境。交互样本对共享 SVG 场景进行折射，文字与进度实时同步；不提供任意页面内容的捕获。iPhone 与 iPad 的实机表现继续结合设备反馈验证。',
  'Show input report': '显示输入报告',
  'Local input report': '本地输入报告',
  'Copy input report': '复制输入报告',
  'Report copied.': '报告已复制。',
  'Select the report text to copy.': '请选择报告文字后复制。',
  'All rights reserved.': '保留所有权利。',
  'License notice': '权利声明',
};

function isLanguage(value: unknown): value is ShowcaseLanguage {
  return value === 'en' || value === 'zh-CN';
}

function readLanguage(): ShowcaseLanguage {
  try {
    const saved = document.cookie.split(/;\s*/).find(part => part.startsWith(LANGUAGE_COOKIE + '='));
    return saved === LANGUAGE_COOKIE + '=zh-CN' ? 'zh-CN' : 'en';
  } catch { return 'en'; }
}

function saveLanguage(next: ShowcaseLanguage) {
  try {
    const value = next === 'zh-CN' ? 'zh-CN; Max-Age=31536000' : '; Max-Age=0';
    document.cookie = `${LANGUAGE_COOKIE}=${value}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  } catch { /* Browsing and language selection remain usable without storage. */ }
}

type LanguageStatus = 'ready' | 'loading' | 'error';
// One bounded catalog request per locale. Character deduplication avoids asking
// FontFaceSet to match repeated prose; decoded face/shard caching stays native.
const chineseGlyphs = Array.from(new Set((Object.values(SHOWCASE_CHINESE_COPY).join('')+'范围至最多保留位小数按离开输入框应用取消已恢复为已设为已四舍五入为最多个字符已忽略粘贴已取消编辑简体中文').replace(/[\u0000-\u007f]/g, ''))).join('');
// The canonical 590 navigation weight selects MiSans 600. Prepare only the
// navigation/option glyphs at this weight; body copy still needs only 400/500.
const navigationChineseGlyphs = Array.from(new Set(['Experience', 'Components', 'Design', 'Code', 'Language'].map(key => SHOWCASE_CHINESE_COPY[key]).join('')+'简体中文发布检查单')).join('');
let chineseFonts: Promise<void> | null = null;
function prepareChinese(): Promise<void> {
  if (chineseFonts) return chineseFonts;
  if (!document.fonts?.load) return Promise.reject(new Error('Font loading is unavailable.'));
  const requests = [400, 500].map(weight => ({ weight, glyphs: chineseGlyphs }));
  requests.push({ weight: 600, glyphs: navigationChineseGlyphs });
  const request = Promise.all(requests.map(({ weight, glyphs }) => document.fonts.load(`${weight} 16px "MiSans"`, glyphs).then(faces => {
    if (!faces.length || faces.some(face => face.status !== 'loaded')) throw new Error('The Chinese catalog font is unavailable.');
  }))).then(() => undefined);
  chineseFonts = request;
  void request.catch(() => { if (chineseFonts === request) chineseFonts = null; });
  return request;
}

export function useShowcaseLanguage() {
  // Stored Chinese starts with the stable English page and publishes only once
  // body catalog weights and the actual navigation glyphs are ready.
  const [language, updateLanguage] = useState<ShowcaseLanguage>('en');
  const [requestedLanguage, updateRequested] = useState<ShowcaseLanguage>(readLanguage);
  const [languageStatus, setLanguageStatus] = useState<LanguageStatus>(() => readLanguage() === 'zh-CN' ? 'loading' : 'ready');
  const sequence = useRef(0), mounted = useRef(true), observed = useRef<ShowcaseLanguage | null>(null);
  const changeLanguage = useCallback((next: ShowcaseLanguage, explicit: boolean) => {
    if (!isLanguage(next)) return;
    const request = ++sequence.current;
    updateRequested(next);
    const publish = () => {
      if (!mounted.current || request !== sequence.current) return;
      updateLanguage(next);
      setLanguageStatus('ready');
      if (explicit) {
        saveLanguage(next);
        observed.current = readLanguage();
      }
    };
    if (next === 'en') { publish(); return; }
    setLanguageStatus('loading');
    void prepareChinese().then(publish, () => {
      if (mounted.current && request === sequence.current) setLanguageStatus('error');
    });
  }, []);
  const setLanguage = useCallback((next: ShowcaseLanguage) => changeLanguage(next, true), [changeLanguage]);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    const copy = SHOWCASE_METADATA[language];
    document.title = copy.title;
    const metadata = [
      ['meta[property="og:title"],meta[name="twitter:title"]', copy.title],
      ['meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]', copy.description],
      ['meta[property="og:image:alt"],meta[name="twitter:image:alt"]', copy.imageAlt],
      ['meta[property="og:locale"]', copy.locale],
    ] as const;
    for (const [selector, content] of metadata) {
      document.head.querySelectorAll<HTMLMetaElement>(selector).forEach(meta => { meta.content = content; });
    }
  }, [language]);
  useEffect(() => {
    mounted.current = true;
    // Cookies are the shared preference on alvenx.com and are read-only on entry.
    // Recheck when a page returns from the browser cache or another AlvenX tab.
    observed.current = readLanguage();
    changeLanguage(observed.current, false);
    const synchronize = () => {
      if (document.hidden) return;
      const next = readLanguage();
      if (next !== observed.current) {
        observed.current = next;
        changeLanguage(next, false);
      }
    };
    window.addEventListener('focus', synchronize);
    window.addEventListener('pageshow', synchronize);
    document.addEventListener('visibilitychange', synchronize);
    return () => {
      mounted.current = false;
      sequence.current++;
      window.removeEventListener('focus', synchronize);
      window.removeEventListener('pageshow', synchronize);
      document.removeEventListener('visibilitychange', synchronize);
    };
  }, [changeLanguage]);
  const t = useCallback((english: string, values?: Readonly<Record<string, string | number>>): string => {
    const copy = language === 'zh-CN' ? (SHOWCASE_CHINESE_COPY[english] ?? english) : english;
    return values ? copy.replace(/\{(\w+)\}/g, (placeholder, key: string) => String(values[key] ?? placeholder)) : copy;
  }, [language]);
  return { language, requestedLanguage, languageStatus, setLanguage, t };
}

export function LanguageControl({ language, onLanguageChange, busy = false, error = false }: {
  language: ShowcaseLanguage;
  onLanguageChange: (language: ShowcaseLanguage) => void;
  busy?: boolean;
  error?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const english = useRef<HTMLButtonElement>(null);
  const chinese = useRef<HTMLButtonElement>(null);
  const focusOnOpen = useRef<'en' | 'zh-CN' | null>(null);
  const panelId = `showcase-language-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escapeFromOutside = (event: globalThis.KeyboardEvent) => {
      // Safari may leave pointer activation focused on the document. An open compact
      // navigation already owns that dismissal, including resetting this disclosure.
      if (event.key === 'Escape' && !event.defaultPrevented &&
          !root.current?.closest('[data-menu-open="true"]')) {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escapeFromOutside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escapeFromOutside);
    };
  }, [open, close]);
  const focusOption = (option: HTMLButtonElement | null) => {
    if (!option) return;
    option.focus({ preventScroll: true });
    const nav = option.closest('nav');
    if (nav && nav.scrollHeight > nav.clientHeight) {
      const bounds = option.getBoundingClientRect(), visible = nav.getBoundingClientRect();
      nav.scrollTop += Math.min(0, bounds.top - visible.top - 3) +
        Math.max(0, bounds.bottom - visible.bottom + 3);
    }
  };
  useLayoutEffect(() => {
    const option = focusOnOpen.current;
    if (!open || !option) return;
    focusOnOpen.current = null;
    focusOption((option === 'en' ? english : chinese).current);
  }, [open]);
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); close(true);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      if (!open) {
        focusOnOpen.current = event.key === 'ArrowUp' || event.key === 'End' ? 'zh-CN' : 'en';
        setOpen(true);
      } else {
        const next = event.key === 'Home' ? english : event.key === 'End' ? chinese : document.activeElement === english.current ? chinese : english;
        focusOption(next.current);
      }
    }
  };
  return <div className="lab-language" ref={root} onKeyDown={keyboard}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) close(); }}>
    <button ref={trigger} className="lab-language__toggle" type="button" aria-label={language === 'zh-CN' ? '选择语言' : 'Choose language'}
      aria-expanded={open} aria-controls={open ? panelId : undefined} aria-busy={busy || undefined} onClick={() => setOpen(value => !value)}>
      <span className="lab-nav-label ax-cubic-surface"><span>{language === 'zh-CN' ? '语言' : 'Language'}</span><span aria-hidden="true">⌄</span></span>
    </button>
    {open && <div id={panelId} className="lab-language__panel" role="group" aria-label={language === 'zh-CN' ? '展示页语言' : 'Showcase language'}>
      {([
        { code: 'en', label: 'English', ref: english },
        { code: 'zh-CN', label: '简体中文', ref: chinese },
      ] as const).map(({ code, label, ref }) =>
        <button key={code} ref={ref} className="lab-language__option" type="button" lang={code}
          aria-pressed={language === code} onClick={() => { onLanguageChange(code); close(true); }}>
          <span className="lab-nav-label ax-cubic-surface">{label}</span>
          <svg className="lab-language__current" aria-hidden="true" viewBox="0 0 16 16">
            <path d="m3.25 8 3 3 6.5-6.5" />
          </svg>
        </button>
      )}
    </div>}
    <span className="lab-language__status" role="status" aria-live="polite">{busy
      ? (language === 'zh-CN' ? '正在准备中文…' : 'Preparing Chinese…')
      : error ? (language === 'zh-CN' ? '无法加载中文字体，请重试。' : 'Chinese fonts could not load. Please try again.') : ''}</span>
  </div>;
}
