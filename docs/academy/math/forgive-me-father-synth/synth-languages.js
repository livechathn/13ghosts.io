const menu = document.querySelector("[data-synth-languages]");
const key = "academy.synth.language";
const lang = document.documentElement.lang;
const explicit = new URLSearchParams(location.search).get("lang");
try {
  if (["es", "it", "la"].includes(explicit)) {
    localStorage.setItem(key, explicit);
  } else if (lang === "es") {
    const preferred = localStorage.getItem(key);
    const target = [...menu.querySelectorAll("a")].find(a => a.hreflang === preferred);
    if (target && preferred !== "es") location.replace(target.href);
  } else {
    localStorage.setItem(key, lang);
  }
} catch {
  // The links still work when storage is disabled.
}
