const requested = new URLSearchParams(location.search).get("view");
const view = ["a", "b", "c"].includes(requested) ? requested : "b";
const study = document.querySelector("#study");
const scene = study.querySelector(".scene");
const heading = study.querySelector("h1");
const caption = study.querySelector(".caption");
const reveal = study.querySelector(".reveal");
const index = study.querySelector(".index");

const spaces = [
  { name: "Across the lake", image: "/through-the-glass/shore.webp", position: "65% 28%", text: "The bronze gable catches the last of the lake light." },
  { name: "Inside the pavilion", image: "/through-the-glass/aisle.webp", position: "51% 48%", text: "The aisle opens toward the water beneath a roof of glass." },
  { name: "At the water", image: "/estate/lakeside-bungalow.webp", position: "42% 55%", text: "A quieter room opens onto the shore after the celebration." }
];

const titles = { a: "The evening begins here.", b: "Through the glass.", c: "Rooms by the lake." };
study.dataset.view = view;
heading.textContent = titles[view];
document.querySelector(`.studies a[href="?view=${view}"]`).setAttribute("aria-current", "page");

function show(stop, animate = true) {
  const place = spaces[stop];
  study.dataset.scene = stop;
  scene.style.setProperty("--scene-image", `url("${place.image}")`);
  scene.style.setProperty("--position", place.position);
  caption.textContent = place.text;
  reveal.firstChild.textContent = stop === 1 ? "Return to the lake " : "Enter the pavilion ";
  [...index.children].forEach((button, item) => button.setAttribute("aria-pressed", item === stop));
  if (animate) {
    scene.classList.remove("changing");
    requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.add("changing")));
  }
}

for (const [item, place] of spaces.entries()) {
  if (view === "b" && item > 1) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = place.name;
  button.addEventListener("click", () => show(item));
  index.append(button);
}
reveal.addEventListener("click", () => show(study.dataset.scene === "1" ? 0 : 1));

for (const place of spaces) {
  const image = new Image();
  image.src = place.image;
}
show(0, false);
