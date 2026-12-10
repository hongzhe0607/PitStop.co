// The welcome animation plays on the first home page view of a visit only.
// Loaded in <head> without "defer" so it runs before the page is drawn.
try {
  if (sessionStorage.getItem("pitstopIntroSeen")) {
    document.documentElement.classList.add("intro-seen");
  } else {
    sessionStorage.setItem("pitstopIntroSeen", "1");
  }
} catch {
  // Private browsing can block storage; then the animation just plays as before.
}
