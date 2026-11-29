import * as React from 'react';
import { FluentProvider, Theme, webLightTheme } from '@fluentui/react-components';
import { MotionContext, useEnvironmentPrefs } from '../../hooks/useMedia';
import { IPortfolioProps, Portfolio } from './Portfolio';

export interface IPortfolioAppProps extends IPortfolioProps {
  theme?: Theme;
  /** Section background colour from SharePoint's theme variant, so the web part blends in. */
  background?: string;
  forceReducedMotion?: boolean;
}

/** Wraps the web part in Fluent's provider (tokens become CSS variables) and the motion preferences. */
export const PortfolioApp: React.FC<IPortfolioAppProps> = ({ theme, background, forceReducedMotion, ...rest }) => {
  const prefs = useEnvironmentPrefs(forceReducedMotion);
  return (
    <FluentProvider theme={theme || webLightTheme} style={{ background: background || 'transparent' }}>
      <MotionContext.Provider value={prefs}>
        <Portfolio {...rest} />
      </MotionContext.Provider>
    </FluentProvider>
  );
};
