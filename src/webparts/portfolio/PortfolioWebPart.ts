import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Version } from '@microsoft/sp-core-library';
import {
  type IPropertyPaneConfiguration,
  PropertyPaneDropdown,
  PropertyPaneSlider,
  PropertyPaneTextField
} from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { IReadonlyTheme, ThemeChangedEventArgs, ThemeProvider } from '@microsoft/sp-component-base';
import { webDarkTheme, webLightTheme, type Theme } from '@fluentui/react-components';
import { createV9Theme } from '@fluentui/react-migration-v8-v9';
import { spfi, SPFx } from '@pnp/sp';
import { BrowserFetch } from '@pnp/queryable';

import * as strings from 'PortfolioWebPartStrings';
import { PortfolioApp, IPortfolioAppProps } from './components/Portfolio/PortfolioApp';
import { IPerson } from './models/IProject';
import { IPortfolioService } from './services/IPortfolioService';
import { MockPortfolioService, MockSaves, MockScenario } from './services/MockPortfolioService';
import { PortfolioService } from './services/PortfolioService';

export interface IPortfolioWebPartProps {
  title: string;
  dataSource: 'mock' | 'list';
  listTitle: string;
  followsListTitle: string;
  pageSize: number;
  mockScenario: MockScenario;
  mockSaves: MockSaves;
}

export default class PortfolioWebPart extends BaseClientSideWebPart<IPortfolioWebPartProps> {
  private _root: Root | undefined;
  private _themeProvider: ThemeProvider | undefined;
  private _theme: IReadonlyTheme | undefined;
  private _service: IPortfolioService | undefined;
  private _serviceKey = '';

  protected async onInit(): Promise<void> {
    await super.onInit();
    // Read the section's theme variant (None, Neutral, Soft, Strong), so the web part matches its section.
    this._themeProvider = this.context.serviceScope.consume(ThemeProvider.serviceKey);
    this._theme = this._themeProvider.tryGetTheme();
    this._themeProvider.themeChangedEvent.add(this, (args: ThemeChangedEventArgs) => {
      this._theme = args.theme;
      this.render();
    });
  }

  public render(): void {
    const isMock = this.properties.dataSource !== 'list';
    const user: IPerson = {
      id: 0,
      displayName: this.context.pageContext.user.displayName,
      email: this.context.pageContext.user.email || this.context.pageContext.user.loginName
    };
    const service = this._getService();

    const props: IPortfolioAppProps = {
      service,
      currentUser: isMock ? (service as MockPortfolioService).currentUser : user,
      title: this.properties.title || 'Project portfolio',
      pageSize: Math.max(10, Math.min(500, this.properties.pageSize || 100)),
      listTitle: this.properties.listTitle || 'Projects',
      theme: this._v9Theme(),
      background: this._theme && this._theme.semanticColors ? this._theme.semanticColors.bodyBackground : undefined
    };

    if (!this._root) this._root = createRoot(this.domElement);
    this._root.render(React.createElement(PortfolioApp, props));
  }

  /** One service per configuration. A new one reloads the data. */
  private _getService(): IPortfolioService {
    const p = this.properties;
    const key = p.dataSource === 'list' ? `list|${p.listTitle}|${p.followsListTitle}` : `mock|${p.mockScenario}|${p.mockSaves}`;
    if (this._service && key === this._serviceKey) return this._service;
    this._serviceKey = key;
    if (p.dataSource === 'list') {
      // BrowserFetch replaces PnPjs's retrying fetch, so a 429 reaches the UI and shows the countdown.
      const sp = spfi().using(SPFx(this.context), BrowserFetch());
      this._service = new PortfolioService(sp, {
        listTitle: p.listTitle || 'Projects',
        followsListTitle: p.followsListTitle || 'ProjectFollows',
        currentUser: { id: 0, displayName: this.context.pageContext.user.displayName, email: this.context.pageContext.user.email }
      });
    } else {
      this._service = new MockPortfolioService({ scenario: p.mockScenario || 'normal', saves: p.mockSaves || 'succeed' });
    }
    return this._service;
  }

  /** Maps the SharePoint (Fluent v8) theme into a Fluent v9 theme. */
  private _v9Theme(): Theme {
    const t = this._theme;
    if (!t || !t.palette) return webLightTheme;
    const base = t.isInverted ? webDarkTheme : webLightTheme;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return createV9Theme(t as any, base);
  }

  protected onDispose(): void {
    if (this._root) this._root.unmount();
    this._root = undefined;
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  protected get disableReactivePropertyChanges(): boolean {
    return false;
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    const isMock = this.properties.dataSource !== 'list';
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.BasicGroupName,
              groupFields: [
                PropertyPaneTextField('title', { label: strings.TitleFieldLabel }),
                PropertyPaneDropdown('dataSource', {
                  label: strings.DataSourceFieldLabel,
                  options: [
                    { key: 'mock', text: strings.DataSourceMock },
                    { key: 'list', text: strings.DataSourceList }
                  ]
                }),
                PropertyPaneTextField('listTitle', { label: strings.ListTitleFieldLabel, disabled: isMock }),
                PropertyPaneTextField('followsListTitle', { label: strings.FollowsListTitleFieldLabel, disabled: isMock }),
                PropertyPaneSlider('pageSize', { label: strings.PageSizeFieldLabel, min: 10, max: 500, step: 10 })
              ]
            },
            ...(isMock
              ? [
                  {
                    groupName: strings.MockGroupName,
                    groupFields: [
                      PropertyPaneDropdown('mockScenario', {
                        label: strings.MockScenarioFieldLabel,
                        options: [
                          { key: 'normal', text: 'Normal' },
                          { key: 'slow', text: 'Slow network' },
                          { key: 'empty', text: 'Empty list' },
                          { key: 'error', text: 'Error (HTTP 503)' },
                          { key: 'partial', text: 'Partial (a later page fails)' },
                          { key: 'throttled', text: 'Throttled (HTTP 429)' }
                        ]
                      }),
                      PropertyPaneDropdown('mockSaves', {
                        label: strings.MockSavesFieldLabel,
                        options: [
                          { key: 'succeed', text: 'Succeed' },
                          { key: 'fail', text: 'Fail' },
                          { key: 'conflict', text: 'Conflict (HTTP 412)' }
                        ]
                      })
                    ]
                  }
                ]
              : [])
          ]
        }
      ]
    };
  }
}
