const byId = selector => document.querySelector(selector);
const picker = byId("#edition-picker");
const frame = byId("#game-frame");
let reviewState = null;
let selectedId = new URLSearchParams(location.search).get("edition");

try {
  localStorage.setItem("go-figure-demo-seen-v1", "1");
} catch {}

async function request(path, body) {
  const response = await fetch(path, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  } : { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The review action failed.");
  return result;
}

function selectedGame() {
  return reviewState.games.find(game => game.id === picker.value);
}

function iframeUrl() {
  return `../../dist/country/index.html?game=${encodeURIComponent(picker.value)}&review=1`;
}

function render() {
  if (!reviewState) return;
  const current = selectedGame();
  if (!current) return;
  picker.value = current.id;
  byId("#edition-title").textContent = current.id;
  byId("#play-status").textContent = `Country games: ${current.completedStyles.includes("country-games") ? "played ✓" : "not played yet"}`;
  byId("#approval-status").textContent = current.queued
    ? `Approved${current.releaseDate ? ` · scheduled ${current.releaseDate}` : " · waiting for release dates"}`
    : current.completedStyles.includes("country-games") ? "Ready for approval" : "Complete the Country games version to unlock approval.";
  byId("#approve").disabled = current.queued || !current.completedStyles.includes("country-games");
  byId("#approve").textContent = current.queued ? "In release line" : "Approve for release";
  byId("#withdraw").hidden = !current.queued || !!current.releaseDate;
  byId("#action-message").textContent = "";
  byId("#edition-picker").selectedIndex = reviewState.games.findIndex(game => game.id === current.id);
  const ordered = reviewState.queue.map(id => reviewState.games.find(game => game.id === id)).filter(Boolean);
  byId("#queue-summary").textContent = ordered.length
    ? `${ordered.length} approved ${ordered.length === 1 ? "game" : "games"} · release order follows approval order.`
    : "No editions approved yet.";
  byId("#release-queue").innerHTML = ordered.map((game, index) =>
    `<li>${String(index + 1).padStart(2, "0")} · ${game.id}${game.releaseDate ? ` · ${game.releaseDate}` : " · date not prepared"}</li>`
  ).join("");
  const unscheduled = ordered.filter(game => !game.releaseDate).length;
  const readyToStart = reviewState.queue.length >= 14;
  byId("#prepare-release").disabled = !(unscheduled && (reviewState.releaseStartDate || readyToStart));
  byId("#prepare-release").textContent = reviewState.releaseStartDate ? "Append approved games to schedule" : "Prepare first 14 releases";
}

async function refresh(reloadFrame = true) {
  reviewState = await request("/api/state");
  if (!reviewState.games.length) throw new Error("The edition catalog is empty.");
  if (!reviewState.games.some(game => game.id === selectedId)) selectedId = reviewState.games[0].id;
  picker.innerHTML = reviewState.games.map(game => {
    const label = game.queued ? `${game.id} · approved${game.releaseDate ? ` · ${game.releaseDate}` : ""}`
      : game.completedStyles.includes("country-games") ? `${game.id} · played` : `${game.id} · to review`;
    return `<option value="${game.id}">${label}</option>`;
  }).join("");
  picker.value = selectedId;
  render();
  if (reloadFrame) frame.src = iframeUrl();
}

picker.addEventListener("change", () => {
  selectedId = picker.value;
  history.replaceState(null, "", `?edition=${encodeURIComponent(selectedId)}`);
  render();
  frame.src = iframeUrl();
});

byId("#previous").addEventListener("click", () => {
  picker.selectedIndex = (picker.selectedIndex - 1 + picker.options.length) % picker.options.length;
  picker.dispatchEvent(new Event("change"));
});
byId("#next").addEventListener("click", () => {
  picker.selectedIndex = (picker.selectedIndex + 1) % picker.options.length;
  picker.dispatchEvent(new Event("change"));
});

window.addEventListener("message", async event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
  if (event.data?.type !== "gofigure:review-complete" || event.data.edition !== picker.value) return;
  try {
    await request("/api/completed", { edition: event.data.edition, style: event.data.questionStyle });
    await refresh(false);
    byId("#action-message").textContent = `Completed ${event.data.questionStyle}.`;
  } catch (error) {
    byId("#action-message").textContent = error.message;
  }
});

byId("#approve").addEventListener("click", async () => {
  try {
    await request("/api/approve", { edition: picker.value });
    await refresh(false);
    byId("#action-message").textContent = `${picker.value} added to the release line.`;
  } catch (error) {
    byId("#action-message").textContent = error.message;
  }
});

byId("#withdraw").addEventListener("click", async () => {
  try {
    await request("/api/withdraw", { edition: picker.value });
    await refresh(false);
    byId("#action-message").textContent = `${picker.value} removed from the queue. It remains marked as played.`;
  } catch (error) {
    byId("#action-message").textContent = error.message;
  }
});

byId("#prepare-release").addEventListener("click", async () => {
  try {
    const result = await request("/api/publish", {});
    await refresh(false);
    byId("#publish-message").textContent = `${result.scheduledCount} games scheduled from ${result.releaseStartDate} through ${result.lastReleaseDate}. Commit the changed review files and manifest to main to deploy.`;
  } catch (error) {
    byId("#publish-message").textContent = error.message;
  }
});

refresh().catch(error => {
  byId("#edition-title").textContent = "Review page could not load";
  byId("#play-status").textContent = error.message;
});
