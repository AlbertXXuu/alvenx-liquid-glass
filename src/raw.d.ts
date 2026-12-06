declare module "*?raw" { const source: string; export default source; }
declare module 'virtual:alvenx-design-record' {
  export const archiveTag: string;
  export const releaseTag: string;
  export const markup: Readonly<Record<'en' | 'zh-CN', string>>;
}
