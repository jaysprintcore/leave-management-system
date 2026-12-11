import {
  EllipsisOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Dropdown } from 'antd';
import { useNavigate } from 'react-router-dom';

import { useLogout } from '@/features/login/hooks/use-logout';
import { withSuccessMessage } from '@/features/login/components/auth-success-notice';
import { type AuthUser } from '@/features/login/types/auth';
import { useAntdMessage } from '@/hooks/use-antd-message';

export default function UserMenu({ user }: { user?: AuthUser }) {
  const logout = useLogout();
  const navigate = useNavigate();
  const message = useAntdMessage();

  return (
    <Dropdown
      menu={{
        items: [
          { key: 'profile', icon: <UserOutlined />, label: 'Profile' },
          { type: 'divider' },
          { key: 'sign-out', icon: <LogoutOutlined />, label: 'Sign out' },
        ],
        onClick: ({ key }) => {
          if (key === 'profile') {
            void navigate('/profile');
            return;
          }
          if (key === 'sign-out') {
            void logout()
              .then(() => {
                void navigate('/login', {
                  replace: true,
                  state: withSuccessMessage(
                    null,
                    'Signed out successfully.'
                  ),
                });
              })
              .catch((error: unknown) => {
                void message.error(
                  error instanceof Error ? error.message : 'Unable to sign out.'
                );
                void navigate('/login', { replace: true });
              });
          }
        },
      }}
      placement="bottomRight"
      trigger={['click']}
    >
      <Button
        aria-label={`Open ${user?.fullName ?? 'account'} menu`}
        className="inline-flex items-center gap-1"
        type="text"
      >
        <EllipsisOutlined aria-hidden="true" />
      </Button>
    </Dropdown>
  );
}
