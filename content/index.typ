#import "/src/lib.typ": (
  collections-listing, date, hoist-head, posts-listing, special-page,
)
#show: special-page.with(
  title: "浸月之海",
  description: "Paro 的博客",
  header: {
    html.div(id: "sky", role: "img", aria-label: "圆月高悬的夜空", {
      html.div(id: "moon")
      html.div(id: "horizon")
    })
  },
)

#hoist-head("home", html.style(read("home.css")))

无星的夜空中，一轮圆月高悬着。无边的浅水倒映着苍白的月光，稀薄的空气里带着丝丝凉意。你赤脚站在水中，水刚没过脚背，水底柔软的白色凝胶在你的重量下微微下陷。环顾四周，只有一个棕灰色毛发的狼兽人男生背对你坐在水里，默默凝视着圆月。

“欢迎来到*浸月之海*，”狼兽人似乎察觉到了你的到来，侧过头对你说道，“我是 Paro。如果你想先看文章，直接往下翻就可以。不过，或许你还想#link("/about/")[认识一下我本人]，或者#link("/now/")[了解我的近况]？”

#posts-listing()

#collections-listing()

= 友情链接

#link("https://blog.sww.moe/")[swwind]
