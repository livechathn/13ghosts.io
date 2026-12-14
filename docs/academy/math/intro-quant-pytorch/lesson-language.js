const languages = document.querySelector("[data-lesson-languages]");
if (languages) {
  const key = "academy.lesson.language";
  const page = document.documentElement.lang;
  const explicit = new URLSearchParams(location.search).get("lang");
  try {
    if (explicit === "es" || explicit === "zh") {
      localStorage.setItem(key, explicit);
    } else if (page === "es" && localStorage.getItem(key) === "zh") {
      const target = languages.querySelector('a[hreflang="zh-Hans"]');
      if (target) location.replace(target.href);
    } else if (page === "zh-Hans") {
      localStorage.setItem(key, "zh");
    }
  } catch {
    // Links still work when storage is unavailable.
  }
}
