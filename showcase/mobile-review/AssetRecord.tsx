import { archiveTag, markup, releaseTag } from 'virtual:alvenx-design-record';
import type { ShowcaseLanguage } from './localization';

export { releaseTag };

const recordFiles = {
  en: 'design-record.en.md',
  'zh-CN': 'design-record.md',
};

const recordCopy = {
  en: {
    measurements: 'Measurements (JSON)',
    english: 'Design record in English (Markdown)',
    chinese: 'Design record in Simplified Chinese (Markdown)',
  },
  'zh-CN': {
    measurements: '测量记录（英文 JSON）',
    english: '英文设计记录（Markdown）',
    chinese: '简体中文设计记录（Markdown）',
  },
};

export function AssetRecord({ repository, language, t }: {
  repository: string;
  language: ShowcaseLanguage;
  t: (text: string) => string;
}) {
  const root = new URL(import.meta.env.PROD ? '../' : '../../', import.meta.url);
  const docs = new URL('docs/', root);
  const evidence = new URL('reviews/2026-11-25/asset-record/', docs);
  const file = (name: string) => new URL(name, evidence).href;
  const copy = recordCopy[language];
  return <section id="asset-record" className="lab-section lab-asset-record" aria-labelledby="asset-record-heading">
    <h2 id="asset-record-heading">{t('Design record')}</h2>
    <div className="lab-doc-links">
      <a href={`${repository}/releases/tag/${releaseTag}`}>{t('Fixed source and release')} <span aria-hidden="true">↗</span></a>
      <a href={`${repository}/tree/${archiveTag}/docs/reviews/2026-11-25/asset-record`}>{t('Reproduction evidence')} <span aria-hidden="true">↗</span></a>
      <a href={file('measurements.json')} hrefLang="en" type="application/json">{copy.measurements} <span aria-hidden="true">↗</span></a>
    </div>
    <article lang={language} aria-labelledby="asset-record-heading" dangerouslySetInnerHTML={{ __html: markup[language] }}/>
    <div className="lab-doc-links">
      <a href={new URL(recordFiles.en, docs).href} hrefLang="en" download>{copy.english} <span aria-hidden="true">↓</span></a>
      <a href={new URL(recordFiles['zh-CN'], docs).href} hrefLang="zh-CN" download>{copy.chinese} <span aria-hidden="true">↓</span></a>
    </div>
    <figure>
      <video aria-label={t('Shared light on the input and send button')} controls playsInline preload="none"
        poster={file('rail-light-phase-a.png')} width="1200" height="780" src={file('shared-light-controls.webm')}/>
      <figcaption>{t('Shared light on the input and send button')}</figcaption>
    </figure>
    <div className="lab-doc-links">
      <a href={file('chamber-title-desktop.png')}>{t('Chamber on desktop')} <span aria-hidden="true">↗</span></a>
      <a href={file('chamber-title-narrow-390.png')}>{t('Chamber on a narrow screen')} <span aria-hidden="true">↗</span></a>
      <a href={file('menu-compact-890.png')}>{t('Responsive menu')} <span aria-hidden="true">↗</span></a>
    </div>
  </section>;
}
