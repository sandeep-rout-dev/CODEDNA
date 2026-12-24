// Runs before the page is drawn, so that a visitor who chose another theme never sees a flash of light.
try {
  const theme = localStorage.getItem("codedna-theme");
  if (theme === "dark" || theme === "glow") document.documentElement.dataset.theme = theme;
} catch {
  // storage can be blocked: the page is then light
}
