import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

type ToasterProps = { position?: "top-right"; closeButton?: boolean };

// يعرض رسائل النجاح والأخطاء التي تنشئها react-toastify.
export function Toaster(props: ToasterProps) {
  return <ToastContainer {...props} />;
}
