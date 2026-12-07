import { ConfigProvider } from 'antd';
import { RouterProvider } from 'react-router-dom';

import { router } from '@/routes';
import { appTheme } from '@/theme/design-tokens';

import { AppProvider } from './provider';

export default function App() {
  return (
    <ConfigProvider theme={appTheme}>
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    </ConfigProvider>
  );
}
