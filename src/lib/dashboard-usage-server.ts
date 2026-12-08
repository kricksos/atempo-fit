export function dashboardUsageEnabled() {
  return process.env.DASHBOARD_USAGE_ANALYTICS_ENABLED === "true";
}

export function webSessionUsageEnabled() {
  return process.env.WEB_SESSION_ANALYTICS_ENABLED === "true";
}
