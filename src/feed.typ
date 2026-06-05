#import "@preview/exemel:0.1.0": to-xml

#import "pages/page.typ": query-pages-by-type
#import "config.typ": with-config
#import "utils.typ": text-lang

/// - date (datetime):
/// -> str
#let rfc-822(date) = date.display(
  "[weekday repr:short], [day] [month repr:short] [year] 00:00:00 GMT",
)

#let setup-feed() = with-config(config => {
  let all-pages = (
    ..query-pages-by-type("post"),
    ..query-pages-by-type("collection"),
  ).filter(it => not it.hidden)

  let pub-date = calc.max(..all-pages.map(
    it => if it.updated == none {
      it.published
    } else {
      it.updated
    },
  ))

  let items = all-pages
    .sorted(key: it => if it.updated == none {
      it.published
    } else {
      it.updated
    })
    .rev()
    .map(it => {
      let children = ()
      children.push((tag: "title", children: (it.title,)))
      let link = (
        config.link
          + it
            .document
            .path
            .trim("/", at: start, repeat: false)
            .trim("index.html", at: end, repeat: false)
      )
      children.push((tag: "link", children: (link,)))
      if it.description != none {
        children.push((tag: "description", children: (it.description,)))
      }
      for tag in it.tags {
        children.push((tag: "category", children: ("#" + tag,)))
      }
      children.push((tag: "guid", children: (link,)))
      children.push((
        tag: "pubDate",
        children: (
          rfc-822(if it.updated == none {
            it.published
          } else {
            it.updated
          }),
        ),
      ))
      (tag: "item", children: children)
    })

  let channel = (
    tag: "channel",
    children: (
      (tag: "title", children: (config.title,)),
      (tag: "link", children: (config.link,)),
      (tag: "description", children: (config.description,)),
      (tag: "language", children: (text-lang(),)),
      (tag: "copyright", children: (config.copyright,)),
      (tag: "pubDate", children: (rfc-822(pub-date),)),
      (tag: "lastBuildDate", children: (rfc-822(datetime.today()),)),
      (
        tag: "atom:link",
        attrs: (
          href: config.link + "feed.xml",
          rel: "self",
          type: "application/rss+xml",
        ),
      ),
      ..items,
    ),
  )
  let feed = to-xml((
    tag: "rss",
    attrs: (
      version: "2.0",
      "xmlns:atom": "http://www.w3.org/2005/Atom",
    ),
    children: (channel,),
  ))

  asset("/feed.xml", feed)
})
