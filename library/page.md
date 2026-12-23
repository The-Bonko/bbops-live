# page: Page
Shelf: Page

What a graph that is a whole web page tells search engines and the apps a link is shared in: the title, a sentence about the page, a picture for a shared link and the one address of the page. It needs no wires: one Page anywhere in the graph is enough. When the graph is mounted as the page (mount with head: true) the runtime puts it in the head of the document; when publishing, tools/pagebake.mjs writes it into the HTML file, with the words and links of the graph as plain HTML beside the canvas, so a search engine reads them without running the page.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- the picture

## Sliders (name = start value, range)
- title = "" (text): the title in the browser tab and in search results; empty takes the title of the project. Keep it under about 60 letters
- description = "" (text): one or two sentences about the page, shown under the title in search results and under a shared link. About 150 letters
- image = "" (text): the picture of a shared link: a path beside the page or a full address, best 1200 x 630. Empty: tools/pagebake.mjs makes a still of the canvas when publishing
- url = "" (text): the address of this page on the web, as https://bbops.live/. Search engines take it as the one address of the page, also when it is reached by another
- site = "" (text): the name of the site the page belongs to, shown above a shared link
- kind = "website" (one of website | app | article): what the page is for search engines: a website, an app that runs in the browser (a tool, a game, a kiosk) or an article
- index = "on" (one of on | off): off asks search engines to leave the page out of their results (a kiosk, a test page)
- prerender = "on" (one of on | off): on: when publishing, the words and links of the graph go into the page as plain HTML, for search engines and for a browser without a GPU
