import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { NavLogo } from '@/components/brand';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: <NavLogo />, url: '/' },
    themeSwitch: { enabled: false },
  };
}
