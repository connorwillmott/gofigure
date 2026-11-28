(() => {
  const storageKey = "go-figure-look";
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let look = "arcade";
  try {
    if (localStorage.getItem(storageKey) === "classic") look = "classic";
  } catch {}

  function applyLook() {
    document.documentElement.dataset.look = look;
    themeColor.content = look === "arcade" ? "#2339bd" : "#f8f4ea";
  }

  applyLook();
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.querySelector("#look");
    picker.value = look;
    picker.addEventListener("change", () => {
      look = picker.value;
      applyLook();
      try { localStorage.setItem(storageKey, look); } catch {}
    });
  });
})();
