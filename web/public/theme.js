// Runs before the page is drawn, so that a visitor who chose dark never sees a flash of light.
try {
  if (localStorage.getItem("codedna-theme") === "dark") document.documentElement.dataset.theme = "dark";
} catch {
  // storage can be blocked: the page is then light
}
