import * as React from 'react';
import { Link, Toast, ToastBody, ToastTitle, useToastController } from '@fluentui/react-components';

export interface INotify {
  intent: 'success' | 'error' | 'info' | 'warning';
  title: string;
  body?: string;
  action?: { label: string; run: () => void };
}

/** 5 s each, paused on hover or focus. Errors are announced assertively (role=alert). */
export function useToasts(toasterId: string): (n: INotify) => void {
  const { dispatchToast, dismissToast } = useToastController(toasterId);
  const seq = React.useRef(0);
  return React.useCallback(
    ({ intent, title, body, action }: INotify) => {
      const id = `t${++seq.current}`;
      dispatchToast(
        <Toast>
          <ToastTitle
            action={
              action ? (
                <Link
                  onClick={() => {
                    dismissToast(id);
                    action.run();
                  }}
                >
                  {action.label}
                </Link>
              ) : undefined
            }
          >
            {title}
          </ToastTitle>
          {body && <ToastBody>{body}</ToastBody>}
        </Toast>,
        { toastId: id, intent, timeout: 5000, pauseOnHover: true, pauseOnWindowBlur: true, politeness: intent === 'error' ? 'assertive' : 'polite' }
      );
    },
    [dispatchToast, dismissToast]
  );
}
