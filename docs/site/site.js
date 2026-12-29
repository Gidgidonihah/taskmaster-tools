const DEMO = "https://taskmaster-tools.onrender.com";

// Wakes the sleeping demo while the visitor reads. The answer is opaque, and
// its arrival is all the page needs.
const wake = document.querySelector(".wake");
if (wake) {
  wake.textContent = "The demo is waking up. That takes about a minute.";
  fetch(`${DEMO}/health`, { mode: "no-cors" })
    .then(() => {
      wake.textContent = "The demo is awake.";
    })
    .catch(() => {
      wake.textContent = "The demo runs on a free host. The first page can take a minute.";
    });
}

const players = [
  ["Andy", 4],
  ["Tom", 6],
  ["Ron", 10],
  ["April", 10],
  ["Ann", 11],
  ["Donna", 12],
  ["Leslie", 14],
];
for (const board of document.querySelectorAll(".board")) {
  board.innerHTML = players
    .map(
      ([name, total]) =>
        `<li><div class="frame"><img src="site/cast/${name}.jpg" alt="${name}"></div><p class="seal">${total}</p></li>`,
    )
    .join("");
}

for (const pre of document.querySelectorAll("pre")) {
  const button = document.createElement("button");
  button.className = "copy";
  button.textContent = "Copy";
  button.onclick = () => {
    navigator.clipboard.writeText(pre.firstChild.textContent.trim());
    button.textContent = "Copied";
  };
  pre.append(button);
}
