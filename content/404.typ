#import "/src/lib.typ": hoist-head, special-page
#show: special-page.with(
  title: "找不到页面 - 浸月之海",
  breadcrumb: true,
  header: html.h1[找不到页面],
)

你想找的页面似乎已经不存在了，或者从来不曾存在过。

#link("/")[返回主页]#html.span(id: "back-text")[，或者#html.button(id: "back", class: "link")[返回上一页]]？

#hoist-head("404", {
  html.noscript(html.style(
    ```
    #back-text {
      display: none;
    }
    ```.text,
  ))
  html.script(
    type: "module",
    ```
    window.addEventListener("click", (e) => {
      if (e.target.matches("#back")) {
        history.back();
      }
    });
    ```.text,
  )
})
