import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import {useDocsSidebar} from '@docusaurus/plugin-content-docs/client';
import DeprecatedBanner, {
  useIsDeprecatedDocPage,
} from '@site/src/components/DeprecatedBanner';
import styles from './styles.module.css';

export default function DocRootLayoutMain({
  hiddenSidebarContainer,
  children,
}: {
  hiddenSidebarContainer: boolean;
  children: ReactNode;
}): ReactNode {
  const sidebar = useDocsSidebar();
  const showDeprecatedBanner = useIsDeprecatedDocPage();
  return (
    <main
      className={clsx(
        styles.docMainContainer,
        (hiddenSidebarContainer || !sidebar) && styles.docMainContainerEnhanced,
        // Stack the banner above the content container instead of sharing
        // the flex row with it.
        showDeprecatedBanner && styles.docMainContainerColumn,
      )}>
      {showDeprecatedBanner && <DeprecatedBanner />}
      <div
        className={clsx(
          'container padding-top--md padding-bottom--lg',
          styles.docItemWrapper,
          hiddenSidebarContainer && styles.docItemWrapperEnhanced,
        )}>
        {children}
      </div>
    </main>
  );
}
