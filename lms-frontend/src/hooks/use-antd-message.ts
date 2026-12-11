import { App as AntdApp } from 'antd';

export function useAntdMessage() {
  return AntdApp.useApp().message;
}
