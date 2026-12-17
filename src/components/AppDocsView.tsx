import React from 'react';
import { InlineAppDocsPanel } from './AppGuideModal';
import type { NavSection } from '../types';

export { InlineAppDocsPanel };

export const InlineAppDocsView: React.FC<{
  appId?: NavSection;
  onBackToHome?: () => void;
  onOpenEditor?: () => void;
  editorButtonLabel?: string;
}> = ({ appId = 'motion-3d', onBackToHome, onOpenEditor, editorButtonLabel }) => {
  return (
    <InlineAppDocsPanel
      appId={appId}
      onBackToHome={onBackToHome}
      onOpenEditor={onOpenEditor}
      editorButtonLabel={editorButtonLabel}
    />
  );
};
