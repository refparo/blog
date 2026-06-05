const crossIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

const listing = document.querySelector(".listing");
const listingOriginalHTML = listing.innerHTML;

const filterElem = document.querySelector("#filter");
const filterElemOriginalHTML = filterElem.innerHTML;

onHashChange(false);
window.addEventListener("hashchange", onHashChange);

function onHashChange(undoChange = true) {
  if (location.hash.startsWith("#tag:")) {
    const tag = decodeURIComponent(location.hash.slice("#tag:".length));

    const items = listing.querySelectorAll(".listing > li");
    listing.replaceChildren(
      ...Array.prototype.filter.call(items, (el) =>
        el.dataset.tags?.split(" ").includes(tag),
      ),
    );

    filterElem.innerHTML = `
      正在筛选标签：#${tag}
      <a href="#filter" aria-label="取消筛选">${crossIcon}</a>
    `;

    filterElem.scrollIntoView();
  } else if (undoChange) {
    listing.innerHTML = listingOriginalHTML;
    filterElem.innerHTML = filterElemOriginalHTML;
  }
}
