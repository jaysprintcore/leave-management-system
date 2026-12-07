import {
  EllipsisOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Dropdown } from 'antd';
import { useNavigate } from 'react-router-dom';

import { useLogout } from '@/features/login/hooks/use-logout';
import { type AuthUser } from '@/features/login/types/auth';
import { getUserInitials } from '@/features/profile/types/profile';

export default function UserMenu({ user }: { user?: AuthUser }) {
  const logout = useLogout();
  const navigate = useNavigate();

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
            logout();
            void navigate('/login', { replace: true });
          }
        },
      }}
      placement="bottomRight"
      trigger={['click']}
    >
      <Button
        aria-label="Open account menu"
        className="inline-flex items-center gap-1"
        type="text"
      >
        {/*<Avatar
          alt={user ? `${user.fullName} profile picture` : 'Profile'}
          className="bg-brand-subtle text-brand-active"
          size="small"
          src={user?.profilePictureUrl}
        >
          {user ? getUserInitials(user.fullName) : <UserOutlined />}
        </Avatar> */}
        <EllipsisOutlined aria-hidden="true" />
      </Button>
    </Dropdown>
  );
}
