document.getElementById("year").textContent = new Date().getFullYear();
const articles = document.getElementById("latest-articles");
if (articles && location.protocol !== "file:") {
  fetch("/api/articles", { headers: { Accept: "text/html" } })
    .then(response => { if (!response.ok) throw new Error("Articles unavailable"); return response.text(); })
    .then(markup => { articles.innerHTML = markup; })
    .catch(() => {});
}
