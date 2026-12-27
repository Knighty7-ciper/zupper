import React from "react";
import CheckCircleOutlineIcon from "@material-ui/icons/CheckCircleOutline";
import ErrorOutlineIcon from "@material-ui/icons/ErrorOutline";
import InfoOutlinedIcon from "@material-ui/icons/InfoOutlined";
import CloseIcon from "@material-ui/icons/Close";
import "./Toast.css";

export function showToast(dispatch, message, tone = "info") {
  if (!message) return;
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  dispatch({ type: "ADD_TOAST", toast: { id, message, tone } });
  window.setTimeout(() => {
    dispatch({ type: "REMOVE_TOAST", id });
  }, 4500);
}

function ToastStack({ toasts, dispatch }) {
  if (!toasts || !toasts.length) return null;
  return (
    <div className="toastStack" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const tone = toast.tone || "info";
        return (
          <div className={`toast toast--${tone}`} key={toast.id}>
            {tone === "success" ? (
              <CheckCircleOutlineIcon className="toast__icon" />
            ) : tone === "error" ? (
              <ErrorOutlineIcon className="toast__icon" />
            ) : (
              <InfoOutlinedIcon className="toast__icon" />
            )}
            <span className="toast__message">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              aria-label="Dismiss notification"
              onClick={() => dispatch({ type: "REMOVE_TOAST", id: toast.id })}
            >
              <CloseIcon />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastStack;
