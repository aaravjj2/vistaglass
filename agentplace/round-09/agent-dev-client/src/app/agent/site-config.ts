import './theme.css';
import type { AgentLogo } from '@/app/lib/stage/StageHeader.tsx';
import { defineMessages, type MessageDescriptor } from 'react-intl';

const messages = defineMessages({
  composer: {
    id: 'vistaglass.composer',
    defaultMessage: 'Tell us about your wedding plans…',
    description: 'Invitation inside the empty Vistaglass planning composer.',
  },
});
export interface SiteConfig {
  brandName: string;
  logo?: AgentLogo;
  appearance: 'light' | 'dark' | 'auto';
  placeholder?: MessageDescriptor;
}
export const SITE_CONFIG: SiteConfig = {
  brandName: 'Vistaglass Lakeside Estates',
  appearance: 'dark',
  placeholder: messages.composer,
};