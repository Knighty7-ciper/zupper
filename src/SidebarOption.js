import React from "react";
import "./SidebarOption.css";

function SidebarOption({
  option = "test",
  Icon,
  onClick,
  active = false,
  badge,
  title,
}) {
  const content = (
    <>
      {Icon && <Icon className="sidebarOption__icon" />}
      {Icon ? <h4>{option}</h4> : <p>{option}</p>}
      {badge !== undefined && badge !== null && (
        <span className="sidebarOption__badge">{badge}</span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`sidebarOption sidebarOption--button${
          active ? " is-active" : ""
        }`}
        onClick={onClick}
        aria-label={title || option}
        aria-current={active ? "page" : undefined}
        title={title || option}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`sidebarOption${active ? " is-active" : ""}`}
      title={title || option}
    >
      {content}
    </div>
  );
}

export default SidebarOption;
