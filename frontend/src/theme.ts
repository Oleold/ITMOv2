import type { ThemeConfig } from 'antd';

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: '#1677ff',
    borderRadius: 10,
    fontFamily:
      "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, Roboto, 'Helvetica Neue', Arial, sans-serif",
    colorBgLayout: '#f5f7fa',
    padding: 16,
    paddingLG: 24,
    paddingSM: 12,
    margin: 16,
    marginLG: 24,
    controlHeight: 40,
  },
  components: {
    Card: {
      borderRadiusLG: 10,
      paddingLG: 24,
    },
    Button: {
      borderRadius: 10,
      fontWeight: 500,
    },
    Input: {
      borderRadius: 10,
    },
    Alert: {
      borderRadiusLG: 10,
    },
    Modal: {
      borderRadiusLG: 10,
    },
  },
};
