import {
  CameraOutlined,
  DeleteOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { Alert, Avatar, Button, Card, Input, Select } from 'antd';
import { useFormik } from 'formik';
import { useEffect, useRef, useState } from 'react';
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
import { useAntdMessage } from '@/hooks/use-antd-message';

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
  const message = useAntdMessage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPicture, setSelectedPicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const profileQuery = useCurrentUserQuery();
  const updateProfileMutation = useUpdateProfileMutation();
  const uploadPictureMutation = useUploadProfilePictureMutation();
  const removePictureMutation = useRemoveProfilePictureMutation();
  const changePasswordMutation = useChangePasswordMutation();
  const user = profileQuery.data;
  const profileFormik = useFormik<ProfileFormValues>({
    enableReinitialize: true,
    initialValues: user
      ? toProfileFormValues(user)
      : { fullName: '', position: '', experienceCategory: null },
    validationSchema: profileSchema,
    onSubmit: (values, { setSubmitting }) => {
      const input: UpdateProfileInput = {
        fullName: values.fullName.trim(),
        position: values.position.trim() || null,
        experienceCategory: values.experienceCategory,
      };
      updateProfileMutation.mutate(input, {
        onSuccess: () => {
          void message.success('Profile saved.');
        },
        onError: (error) => {
          void message.error(error.message);
        },
        onSettled: () => setSubmitting(false),
      });
    },
  });
  const passwordFormik = useFormik<ChangePasswordFormValues>({
    initialValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
    validationSchema: changePasswordFormSchema,
    onSubmit: ({ currentPassword, newPassword }, { setSubmitting }) => {
      changePasswordMutation.mutate(
        { currentPassword, newPassword },
        {
          onSuccess: () => {
            void message.success('Password changed. Please sign in again.');
            void logout()
              .catch((error: unknown) => {
                void message.error(
                  error instanceof Error ? error.message : 'Unable to sign out.'
                );
              })
              .finally(() => {
                void navigate(
                  '/login',
                  {
                    replace: true,
                    state: { passwordChangedSuccess: true },
                  }
                );
              });
          },
          onError: (error) => {
            void message.error(error.message);
          },
          onSettled: () => setSubmitting(false),
        }
      );
    },
  });

  useEffect(() => {
    if (!selectedPicture) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedPicture);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedPicture]);

  const onSelectPicture = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.type)) {
      void message.error('Choose a JPG, JPEG, or PNG image.');
      return;
    }
    if (file.size > PROFILE_PICTURE_MAX_BYTES) {
      void message.error('The profile picture must be 2 MB or smaller.');
      return;
    }

    setSelectedPicture(file);
  };

  const onUploadPicture = () => {
    if (!selectedPicture) return;
    uploadPictureMutation.mutate(selectedPicture, {
      onSuccess: () => {
        setSelectedPicture(null);
        void message.success('Profile picture updated.');
      },
      onError: (error) => {
        void message.error(error.message);
      },
    });
  };

  const onRemovePicture = () => {
    removePictureMutation.mutate(undefined, {
      onSuccess: () => {
        setSelectedPicture(null);
        void message.success('Profile picture removed.');
      },
      onError: (error) => {
        void message.error(error.message);
      },
    });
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
                  {user.profilePictureUrl ? 'Change photo' : 'Upload photo'}
                </Button>
              )}
              <Button
                danger
                disabled={pictureIsBusy || !user.profilePictureUrl}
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
          onSubmit={profileFormik.handleSubmit}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="profile-full-name"
            >
              Full name{' '}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
            <Input
              id="profile-full-name"
              name="fullName"
              onBlur={profileFormik.handleBlur}
              onChange={profileFormik.handleChange}
              required
              status={
                profileFormik.touched.fullName && profileFormik.errors.fullName
                  ? 'error'
                  : undefined
              }
              value={profileFormik.values.fullName}
            />
            {profileFormik.touched.fullName &&
              profileFormik.errors.fullName && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {profileFormik.errors.fullName}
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
            <Input
              id="profile-position"
              maxLength={100}
              name="position"
              onBlur={profileFormik.handleBlur}
              onChange={profileFormik.handleChange}
              status={
                profileFormik.touched.position && profileFormik.errors.position
                  ? 'error'
                  : undefined
              }
              value={profileFormik.values.position}
            />
            {profileFormik.touched.position &&
              profileFormik.errors.position && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {profileFormik.errors.position}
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
            <Select
              allowClear
              className="w-full"
              id="profile-experience"
              onBlur={() =>
                void profileFormik.setFieldTouched('experienceCategory', true)
              }
              onChange={(value) =>
                void profileFormik.setFieldValue(
                  'experienceCategory',
                  value ?? null
                )
              }
              options={experienceCategoryOptions}
              placeholder="Select experience"
              status={
                profileFormik.touched.experienceCategory &&
                profileFormik.errors.experienceCategory
                  ? 'error'
                  : undefined
              }
              value={profileFormik.values.experienceCategory ?? undefined}
            />
            {profileFormik.touched.experienceCategory &&
              profileFormik.errors.experienceCategory && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {profileFormik.errors.experienceCategory}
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
              disabled={
                updateProfileMutation.isPending || profileFormik.isSubmitting
              }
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
          onSubmit={passwordFormik.handleSubmit}
        >
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="current-password"
            >
              Current password{' '}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
            <Input.Password
              autoComplete="current-password"
              id="current-password"
              name="currentPassword"
              onBlur={passwordFormik.handleBlur}
              onChange={passwordFormik.handleChange}
              required
              status={
                passwordFormik.touched.currentPassword &&
                passwordFormik.errors.currentPassword
                  ? 'error'
                  : undefined
              }
              value={passwordFormik.values.currentPassword}
            />
            {passwordFormik.touched.currentPassword &&
              passwordFormik.errors.currentPassword && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {passwordFormik.errors.currentPassword}
                </p>
              )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="new-password"
            >
              New password{' '}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
            <Input.Password
              autoComplete="new-password"
              id="new-password"
              name="newPassword"
              onBlur={passwordFormik.handleBlur}
              onChange={passwordFormik.handleChange}
              required
              status={
                passwordFormik.touched.newPassword &&
                passwordFormik.errors.newPassword
                  ? 'error'
                  : undefined
              }
              value={passwordFormik.values.newPassword}
            />
            {passwordFormik.touched.newPassword &&
              passwordFormik.errors.newPassword && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {passwordFormik.errors.newPassword}
                </p>
              )}
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium text-slate-700"
              htmlFor="confirm-new-password"
            >
              Confirm new password{' '}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </label>
            <Input.Password
              autoComplete="new-password"
              id="confirm-new-password"
              name="confirmNewPassword"
              onBlur={passwordFormik.handleBlur}
              onChange={passwordFormik.handleChange}
              required
              status={
                passwordFormik.touched.confirmNewPassword &&
                passwordFormik.errors.confirmNewPassword
                  ? 'error'
                  : undefined
              }
              value={passwordFormik.values.confirmNewPassword}
            />
            {passwordFormik.touched.confirmNewPassword &&
              passwordFormik.errors.confirmNewPassword && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {passwordFormik.errors.confirmNewPassword}
                </p>
              )}
          </div>
          <div className="flex items-end">
            <Button
              disabled={
                changePasswordMutation.isPending || passwordFormik.isSubmitting
              }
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
