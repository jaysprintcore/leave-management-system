import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAntdMessage } from '@/hooks/use-antd-message';

type RouteState = Record<string, unknown>;

export function withSuccessMessage(
  state: unknown,
  successMessage: string
): RouteState {
  const currentState =
    state !== null && typeof state === 'object' && !Array.isArray(state)
      ? (state as RouteState)
      : {};

  return { ...currentState, successMessage };
}

export default function AuthSuccessNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const message = useAntdMessage();
  const routeState =
    location.state !== null &&
    typeof location.state === 'object' &&
    !Array.isArray(location.state)
      ? (location.state as RouteState)
      : null;
  const successMessage = routeState?.successMessage;

  useEffect(() => {
    if (typeof successMessage !== 'string') return;

    void message.success(successMessage);
    const nextState = { ...routeState };
    delete nextState.successMessage;
    void navigate(
      `${location.pathname}${location.search}${location.hash}`,
      {
        replace: true,
        state: Object.keys(nextState).length > 0 ? nextState : null,
      }
    );
  }, [
    location.hash,
    location.pathname,
    location.search,
    message,
    navigate,
    routeState,
    successMessage,
  ]);

  return null;
}
