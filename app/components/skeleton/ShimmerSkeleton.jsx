import React from "react";

export const ShimmerBox = ({
  width = "100%",
  height = "16px",
  borderRadius = "4px",
  style = {},
}) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius,
        background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 37%, #f0f0f0 63%)",
        backgroundSize: "400% 100%",
        animation: "shimmer 1.2s ease-in-out infinite",
        ...style,
      }}
    />
  );
};

// Inject shimmer keyframes once in the document head
if (typeof window !== "undefined" && !document.getElementById("shimmer-style")) {
  const style = document.createElement("style");
  style.id = "shimmer-style";
  style.innerHTML = `
    @keyframes shimmer {
      0% {
        background-position: -400px 0;
      }
      100% {
        background-position: 400px 0;
      }
    }
  `;
  document.head.appendChild(style);
}
