import { yupResolver } from '@hookform/resolvers/yup';
import {
  CameraOutlined,
  DeleteOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { Alert, Avatar, Button, Card, Input, Select, message } from 'antd';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Controller, type SubmitHandler, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';

import { useCurrentUserQuery } from '@/features/login/hooks/use-current-user-query';
import { useLogout } from '@/features/login/hooks/use-logout';
import { type AuthUser } from '@/features/login/types/auth';
import {
  useChangePasswordMutation,
  useRemoveProfilePictureMutation,
  useUpdateProfileMutation,
  useUploadProfilePictureMutation,
} from '@/features/profile/hooks/use-profile-mutations';
import {
  type ChangePasswordFormValues,
  experienceCategoryOptions,
  getUserInitials,
  type UpdateProfileInput,
} from '@/features/profile/types/profile';
import {
  changePasswordFormSchema,
  type ProfileFormValues,
  profileSchema,
} from '@/features/profile/validation/profile-schema';

const PROFILE_PICTURE_MAX_BYTES = 2 * 1024 * 1024;
const allowedExtensions = new Set(['.jpg', '.jpeg', '.png']);
const allowedMimeTypes = new Set(['image/jpeg', 'image/png']);

function toProfileFormValues(user: AuthUser): ProfileFormValues {
  return {
    fullName: user.fullName,
    position: user.position ?? '',
    experienceCategory: user.experienceCategory ?? null,
  };
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const logout = useLogout();
  const [messageApi, contextHolder] = message.useMessage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPicture, setSelectedPicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const profileQuery = useCurrentUserQuery();
  const updateProfileMutation = useUpdateProfileMutation();
  const uploadPictureMutation = useUploadProfilePictureMutation();
  const removePictureMutation = useRemoveProfilePictureMutation();
  const changePasswordMutation = useChangePasswordMutation();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: yupResolver(profileSchema),
    defaultValues: {
      fullName: '',
      position: '',
      experienceCategory: null,
    },
  });
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors },
  } = useForm<ChangePasswordFormValues>({
    resolver: yupResolver(changePasswordFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  const user = profileQuery.data;

  useLayoutEffect(() => {
    if (user) {
      reset(toProfileFormValues(user));
    }
  }, [reset, user]);

  useEffect(() => {
    if (!selectedPicture) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedPicture);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedPicture]);

  const onSaveProfile: SubmitHandler<ProfileFormValues> = (values) => {
    const input: UpdateProfileInput = {
      fullName: values.fullName,
      position: values.position.trim() || null,
      experienceCategory: values.experienceCategory,
    };
    updateProfileMutation.mutate(input, {
      onSuccess: () => {
        void messageApi.success('Profile saved.');
      },
      onError: (error) => {
        void messageApi.error(error.message);
      },
    });
  };

  const onSelectPicture = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.type)) {
      messageApi.error('Choose a JPG, JPEG, or PNG image.');
      return;
    }
    if (file.size > PROFILE_PICTURE_MAX_BYTES) {
      messageApi.error('The profile picture must be 2 MB or smaller.');
      return;
    }

    setSelectedPicture(file);
  };

  const onUploadPicture = () => {
    if (!selectedPicture) return;
    uploadPictureMutation.mutate(selectedPicture, {
      onSuccess: () => {
        setSelectedPicture(null);
        void messageApi.success('Profile picture updated.');
      },
      onError: (error) => {
        void messageApi.error(error.message);
      },
    });
  };

  const onRemovePicture = () => {
    removePictureMutation.mutate(undefined, {
      onSuccess: () => {
        setSelectedPicture(null);
        void messageApi.success('Profile picture removed.');
      },
      onError: (error) => {
        void messageApi.error(error.message);
      },
    });
  };

  const onChangePassword: SubmitHandler<ChangePasswordFormValues> = ({
    currentPassword,
    newPassword,
  }) => {
    changePasswordMutation.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          resetPasswordForm();
          logout();
          void navigate('/login', {
            replace: true,
            state: { passwordChangedSuccess: true },
          });
        },
        onError: (error) => {
          void messageApi.error(error.message);
        },
      }
    );
  };

  if (profileQuery.isLoading) {
    return <p role="status">Loading your profile…</p>;
  }
  if (profileQuery.isError || !user) {
    return (
      <Alert
        message={profileQuery.error?.message ?? 'Unable to load your profile.'}
        showIcon
        type="error"
      />
    );
  }

  const pictureIsBusy =
    uploadPictureMutation.isPending || removePictureMutation.isPending;

  return (
    <div className="mx-auto max-w-4xl">
      {contextHolder}
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-active">
          Account
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-950">
          My profile
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Manage your personal information and profile picture.
        </p>
      </header>

      <Card>
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <Avatar
            alt={`${user.fullName} profile picture`}
            className="bg-brand-subtle text-brand-active"
            size={96}
            src={previewUrl ?? user.profilePictureUrl}
          >
            {getUserInitials(user.fullName)}
          </Avatar>
          <div className="text-center sm:text-left">
            <h2 className="text-lg font-semibold text-slate-950">
              Profile picture
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              JPG, JPEG, or PNG. Maximum size 2 MB.
            </p>
            <input
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              className="hidden"
              onChange={onSelectPicture}
              ref={fileInputRef}
              type="file"
            />
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              {selectedPicture ? (
                <>
                  <Button
                    disabled={pictureIsBusy}
                    icon={<CameraOutlined />}
                    loading={uploadPictureMutation.isPending}
                    onClick={onUploadPicture}
                    type="primary"
                  >
                    Save photo
                  </Button>
                  <Button
                    disabled={pictureIsBusy}
                    onClick={() => setSelectedPicture(null)}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  disabled={pictureIsBusy}
                  icon={<CameraOutlined />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change photo
                </Button>
              )}
              <Button
                danger
                disabled={pictureIsBusy}
                icon={<DeleteOutlined />}
                loading={removePictureMutation.isPending}
                onClick={onRemovePicture}
              >
                Remove
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Personal information" className="!mt-4">
        <form
          className="grid gap-5 sm:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSaveProfile)(event);
          }}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="profile-full-name"
            >
              Full name
            </label>
            <Input
              value={user.fullName}
              id="profile-full-name"
              status={errors.fullName ? 'error' : undefined}
              {...register('fullName')}
            />
            {errors.fullName && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {errors.fullName.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="profile-position"
            >
              Position
            </label>
            <Controller
              control={control}
              name="position"
              render={({ field }) => (
                <Input
                  id="profile-position"
                  maxLength={100}
                  name={field.name}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  ref={field.ref}
                  status={errors.position ? 'error' : undefined}
                  value={field.value}
                />
              )}
            />
            {errors.position && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {errors.position.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="profile-experience"
            >
              Experience
            </label>
            <Controller
              control={control}
              name="experienceCategory"
              render={({ field }) => (
                <Select
                  allowClear
                  className="w-full"
                  id="profile-experience"
                  onChange={(value) => field.onChange(value ?? null)}
                  options={experienceCategoryOptions}
                  placeholder="Select experience"
                  value={field.value ?? undefined}
                />
              )}
            />
            {errors.experienceCategory && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {errors.experienceCategory.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="profile-email"
            >
              Email
            </label>
            <Input id="profile-email" readOnly value={user.email} />
          </div>
          <div className="flex items-end sm:col-span-2">
            <Button
              disabled={updateProfileMutation.isPending}
              htmlType="submit"
              loading={updateProfileMutation.isPending}
              type="primary"
            >
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title={
          <span>
            <LockOutlined className="mr-2" />
            Change password
          </span>
        }
        className="!mt-4"
      >
        <form
          className="grid gap-5 sm:grid-cols-2"
          noValidate
          onSubmit={(event) => {
            void handlePasswordSubmit(onChangePassword)(event);
          }}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="current-password"
            >
              Current password
            </label>
            <Input.Password
              autoComplete="current-password"
              id="current-password"
              status={passwordErrors.currentPassword ? 'error' : undefined}
              {...registerPassword('currentPassword')}
            />
            {passwordErrors.currentPassword && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {passwordErrors.currentPassword.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="new-password"
            >
              New password
            </label>
            <Input.Password
              autoComplete="new-password"
              id="new-password"
              status={passwordErrors.newPassword ? 'error' : undefined}
              {...registerPassword('newPassword')}
            />
            {passwordErrors.newPassword && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {passwordErrors.newPassword.message}
              </p>
            )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="confirm-new-password"
            >
              Confirm new password
            </label>
            <Input.Password
              autoComplete="new-password"
              id="confirm-new-password"
              status={passwordErrors.confirmNewPassword ? 'error' : undefined}
              {...registerPassword('confirmNewPassword')}
            />
            {passwordErrors.confirmNewPassword && (
              <p className="mt-1 text-sm text-red-600" role="alert">
                {passwordErrors.confirmNewPassword.message}
              </p>
            )}
          </div>
          <div className="flex items-end">
            <Button
              htmlType="submit"
              loading={changePasswordMutation.isPending}
              type="primary"
            >
              Change password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
