const breakButton = document.querySelector("#peccatum #break");
const attackSection = document.querySelector("#ira");
let fromAttack = false;
breakButton.addEventListener("click", () => {
  if (fromAttack) return;
  attackSection.focus({ preventScroll: true });
  location.hash = "ira";
});
document.querySelector("[data-play-break]").addEventListener("click", () => {
  fromAttack = true;
  try {
    breakButton.click();
  } finally {
    fromAttack = false;
  }
  document.querySelector("#peccatum").scrollIntoView({ block: "start" });
  breakButton.focus({ preventScroll: true });
});
