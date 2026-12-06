const crossIcon = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

const { some, filter } = Array.prototype;

const listing = document.querySelector("#post-list");
const listingOriginalChildren = Array.from(listing.children);
const details = listing.querySelector(".listing");
const detailsOriginalChildren = Array.from(details.children);

const items = listing.querySelectorAll("li:has(> .title)");

const filterElem = document.querySelector("#filter");
const filterElemOriginalChildren = Array.from(filterElem.childNodes);

filterPostList();
window.addEventListener("hashchange", filterPostList);

function filterPostList() {
  if (location.hash.startsWith("#tag:")) {
    const tag = decodeURIComponent(location.hash.slice("#tag:".length));

    listing.replaceChildren(
      ...filter.call(items, (el) => {
        const tags = el.querySelector(".tags");
        if (!tags) return false;
        return some.call(tags.children, (it) => it.textContent.slice(1) == tag);
      }),
    );

    filterElem.textContent = `正在筛选标签：#${tag}`;
    const cancelBtn = document.createElement("button");
    cancelBtn.className = "link";
    cancelBtn.ariaLabel = "取消筛选";
    cancelBtn.innerHTML = crossIcon;
    cancelBtn.addEventListener("click", () => {
      history.replaceState(null, "", location.pathname + location.search);
      filterPostList();
    });
    filterElem.appendChild(cancelBtn);
    filterElem.scrollIntoView();
  } else {
    listing.replaceChildren(...listingOriginalChildren);
    details.replaceChildren(...detailsOriginalChildren);
    filterElem.replaceChildren(...filterElemOriginalChildren);
  }
}
