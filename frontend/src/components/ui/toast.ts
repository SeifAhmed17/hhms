import { toast as reactToastify } from "react-toastify";

type ToastOptions = { duration?: number };

function getAutoClose(duration?: number) {
  if (duration === Infinity) return false;
  return duration ?? 5000;
}

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    reactToastify.success(message, { autoClose: getAutoClose(options?.duration) }),
  error: (message: string, options?: ToastOptions) =>
    reactToastify.error(message, { autoClose: getAutoClose(options?.duration) }),
};
