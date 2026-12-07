import { type ThemeConfig } from 'antd';

export const typography = {
  caption: 12,
  secondary: 13,
  body: 14,
  action: 16,
  sectionSmall: 18,
  section: 20,
  pageTitle: 24,
  authTitle: 32,
  lineHeightBody: 1.55,
  lineHeightHeading: 1.25,
  fontWeightStrong: 600,
} as const;

export const brandColors = {
  primary: 'var(--color-brand-primary)',
  hover: 'var(--color-brand-hover)',
  active: 'var(--color-brand-active)',
  border: 'var(--color-brand-border)',
  subtle: 'var(--color-brand-subtle)',
  page: 'var(--color-brand-page)',
} as const;

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: brandColors.primary,
    colorPrimaryHover: brandColors.hover,
    colorPrimaryActive: brandColors.active,
    colorInfo: brandColors.primary,
    colorLink: brandColors.active,
    colorLinkHover: brandColors.hover,
    colorLinkActive: brandColors.active,
    colorSuccess: '#16A34A',
    colorWarning: '#D97706',
    colorError: '#DC2626',
    colorBgLayout: '#F8FAFC',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#E2E8F0',
    colorText: '#0F172A',
    colorTextSecondary: '#475569',
    fontSize: typography.body,
    fontSizeSM: typography.caption,
    fontSizeLG: typography.action,
    fontSizeXL: typography.section,
    fontSizeHeading1: typography.pageTitle,
    fontSizeHeading2: typography.section,
    fontSizeHeading3: typography.sectionSmall,
    fontSizeHeading4: typography.action,
    fontSizeHeading5: typography.body,
    lineHeight: typography.lineHeightBody,
    lineHeightHeading1: typography.lineHeightHeading,
    lineHeightHeading2: typography.lineHeightHeading,
    lineHeightHeading3: typography.lineHeightHeading,
    lineHeightHeading4: typography.lineHeightHeading,
    lineHeightHeading5: typography.lineHeightHeading,
    fontWeightStrong: typography.fontWeightStrong,
    borderRadius: 10,
    controlHeight: 40,
    fontFamily: 'var(--ant-font-family)',
    boxShadowSecondary: '0 8px 24px rgb(15 23 42 / 8%)',
  },
  components: {
    Button: {
      borderRadius: 10,
      controlHeight: 40,
      contentFontSize: typography.action,
      primaryColor: '#0F172A',
    },
    Card: {
      headerFontSize: typography.section,
      borderRadiusLG: 16,
    },
    Form: {
      labelFontSize: typography.body,
      labelColor: '#334155',
    },
    Input: {
      activeBorderColor: brandColors.primary,
      hoverBorderColor: brandColors.border,
      activeShadow: '0 0 0 3px var(--brand-focus-shadow)',
    },
    Layout: {
      bodyBg: '#F8FAFC',
      headerBg: '#FFFFFF',
      siderBg: '#FFFFFF',
    },
    Menu: {
      itemSelectedBg: brandColors.subtle,
      itemSelectedColor: brandColors.active,
      itemHoverBg: '#F0F9FF',
    },
    Modal: {
      contentBg: '#FFFFFF',
      titleFontSize: typography.section,
      headerBg: '#FFFFFF',
    },
    Pagination: {
      itemActiveBg: '#FFFFFF',
    },
    Select: {
      activeBorderColor: brandColors.primary,
      hoverBorderColor: brandColors.border,
      optionSelectedBg: brandColors.subtle,
    },
    Table: {
      headerBg: '#F8FAFC',
      headerColor: '#475569',
      rowHoverBg: '#F0F9FF',
      borderColor: '#E2E8F0',
    },
    Tabs: {
      itemSelectedColor: brandColors.active,
      itemHoverColor: brandColors.hover,
      inkBarColor: brandColors.primary,
    },
  },
};
