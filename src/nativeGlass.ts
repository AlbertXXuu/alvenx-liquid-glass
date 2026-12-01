import {attachHeaderTransmission} from './headerTransmission';

/** Enhance native glass navigation inside one connected DOM root. */
export function mountNativeGlass(root: ParentNode) {
  const headers = root.querySelectorAll<HTMLElement>('[data-ax-header-optics]');
  const disposers = Array.from(headers, header => attachHeaderTransmission(header));
  return () => disposers.forEach(dispose => dispose());
}
