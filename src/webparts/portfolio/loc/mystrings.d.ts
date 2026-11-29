declare interface IPortfolioWebPartStrings {
  PropertyPaneDescription: string;
  BasicGroupName: string;
  TitleFieldLabel: string;
  DataSourceFieldLabel: string;
  DataSourceMock: string;
  DataSourceList: string;
  ListTitleFieldLabel: string;
  FollowsListTitleFieldLabel: string;
  PageSizeFieldLabel: string;
  MockGroupName: string;
  MockScenarioFieldLabel: string;
  MockSavesFieldLabel: string;
}

declare module 'PortfolioWebPartStrings' {
  const strings: IPortfolioWebPartStrings;
  export = strings;
}
