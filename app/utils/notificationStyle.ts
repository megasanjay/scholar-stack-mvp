const NOTIFICATION_STYLES: Record<string, { class: string; icon: string }> = {
  error: { class: "text-error", icon: "i-lucide-circle-x" },
  info: { class: "text-info", icon: "i-lucide-bell" },
  success: { class: "text-success", icon: "i-lucide-circle-check" },
  warning: { class: "text-warning", icon: "i-lucide-triangle-alert" },
};

/** Icon and colour for a notification type; unknown types look like info */
export const notificationStyle = (type: string) =>
  NOTIFICATION_STYLES[type] ?? NOTIFICATION_STYLES.info!;
