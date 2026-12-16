# Storefront review: Accessories store vs the Radios reference

- Date: 2026-12-16
- Destination: https://e6k1bc-u2.myshopify.com/ (live theme "Accessories Ticket 1.3.0", schema 1.3.1)
- Reference: Radios v1.0.5 WooCommerce theme (purchased zip). Its theme screenshot, its `assets/css/main.css` tokens and its Elementor widget list were used. The live demo at themexriver.com/wp/radios/ did not answer during this review, so no fresh demo screenshots were taken.
- Viewports checked: 1366 px desktop and 360 px mobile. Pages: home, `/collections/keyboards`, `/products/hyperx-cloud-iii`.

## Summary

The store is built and the structure is close, but it does not look like Radios. The gap comes from many small things that add up: a different font, round pill buttons, the wrong header layout, off-palette colours, repeated headings, robot-written text, missing badges and ratings, and some broken details on mobile.

Most of these come from four habits:

1. **The agents mixed two design systems.** They kept parts of their own first design plan (Jost font, pill buttons, pastel tiles, the "spec-first" card) and put them on top of Radios. The page looks like neither one.
2. **QA checked that a section exists, not that it looks the same.** Nobody compared the reference and the store side by side, element by element.
3. **Machine-written text went out without review.** Spec labels, card spec lines, descriptions and eyebrow lines are generated and often make no sense.
4. **No checks for edge cases.** These include empty sections, carousel overflow, visible scrollbars, the mobile search and duplicate menu items.

## Reference tokens (from Radios `main.css`)

| Token | Radios | Our store |
| --- | --- | --- |
| Body font | Inter | Inter (correct) |
| Heading font | Inter (light or regular, large) | **Jost 700** |
| Primary colour | `#FF8717` orange | `#FF8717` plus a second red-orange, a blue button and pastel tiles |
| Heading colour | `#121416` | close |
| Light panels | `#F6F6F6`, `#F4F5F8` | black hero, cream and pastel panels |
| Border | `#E5E5E5`, thin | rounded boxed cards |
| Radius | 2 to 5 px on buttons and inputs, 50% on round icons | **50 px pills** on every button and the search |

## Findings

Severity: **H** = visible on first look, fix first. **M** = noticeable. **L** = polish.

### Header

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 1 | H | Top bar is a light strip with small grey text and icons (store location, track order, call us, welcome line), with the date and social icons on the right | Black strip with a solid orange block holding the social icons on the left | Use a light top bar. Put the social icons on the right with no orange block |
| 2 | H | Search is an "All Categories" dropdown, an input and a square orange button with a small radius | Grey pill input with a round black button and no category select | Add the category select and a square orange button with a 3 to 5 px radius |
| 3 | M | Right side of the header: currency, language, then account, wishlist and cart icons with orange count bubbles | "Need a hand?" support block, with the icons moved into the nav as grey circles | Put the icons back in the header row and drop the support block, or move it to the top bar |
| 4 | H | Main nav is a full-width black bar: a hamburger "all categories" button, category links each with a small orange icon, and an orange "Login / Sign Up" button on the right | A floating white pill with an orange outline on black, holding Home, Shop, About, Help and Contact | Rebuild the nav as a full-width dark bar with category links and icons |
| 5 | M | Nav links are all the same colour | "Shop" is grey, so it looks disabled | Give every nav item the same colour |
| 6 | H | Mega menu by family | "Shop" opens one long alphabetical list of about 25 items with its own scrollbar, and it lists both "Keyboards" and "Keyboards & mice" | Build a mega menu in columns by family, and remove or merge the duplicate collections |
| 7 | L | The sticky header covers the top edge | The floating pill leaves a gap, so page content shows above it while scrolling | Make the sticky bar full width with a solid background |
| 8 | L | The logo has an icon and two lines (name plus "Electronics Store") | Plain text name | Keep a slot for an icon and two lines, even while the brand is not final |

### Hero slider

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 9 | H | Light grey background with soft line art. The product sits on a white circle, with a round orange "29% off" badge, an old and a new price, a stock progress bar, a row of thumbnails, and a "Top Product" card with an orange border on the right | Black background. The white-background product photo sits on it as a hard white rectangle (the exact thing the design plan said to avoid). No side card, no thumbnails | Use a light background so the white photos blend in. Add the side product card and the thumbnail switcher |
| 10 | H | Heading in Inter, large and light | Heading in Jost Bold at 55 px. Jost is also used on every heading, button and nav link | Use Inter everywhere, as the Radios tokens say |
| 11 | M | Square-ish buttons, plus a "SHOP NOW →" text link | Orange pill buttons | Use a 3 to 5 px radius on all buttons and inputs |
| 12 | M | Fixed image box | Each slide has a different image size (a narrow microphone, a wide hub), so the layout jumps between slides. During a slide change, two dots were lit at once | Use a fixed-ratio image box and `object-fit: contain`, and keep exactly one active dot |

### Home sections

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 13 | H | A 5-box info strip right under the hero: free shipping, secure payment, 24/7 support, money back, quality | Missing, although the revision ticket asked for it | Add the strip with true claims only (shipping over $99, 30-day returns and so on) |
| 14 | H | Section heading on the left with one word in orange ("Hot **New Arrival** You May Like"), a thin underline, tabs on the right and small arrows | A small orange eyebrow and a big centred Jost heading, the same in every section | Use the Radios heading pattern: left aligned, one orange word, underline, tabs or arrows on the right |
| 15 | H | A tabbed product section and a deal banner with a countdown | No tabs (0 found) and no countdown on the page, although both were in the ticket | Add both. Hide the deal section when its date has passed |
| 16 | H | Product cards have no outer box, only thin vertical dividers between them. Each has an orange "NEW" or "SALE" corner tag, star ratings, a coloured price with the old price crossed out, and icons on hover | Rounded boxed cards with a shadow. No badges, no stars. The brand name is printed again under the price, although it is already in the title | Copy the Radios card style. Show badges only when they are true. Remove the repeated brand line |
| 17 | H | — | The spec line under card titles often makes no sense: "300 mAh" on a keyboard, "6 TB" on a drive enclosure, "Adjustable", "Headset with mic" | Show a spec only when its label matches the product type. Otherwise show nothing |
| 18 | H | Each banner has its own message | Repeated headings: "One hub. More possibilities." 4 times, "Focus on what you hear" 3 times, "Docks" 3 times, "Make yourself heard" 2 times. The same headset photo appears in the hero, a panel and banners. The eyebrow "For your everyday desk" appears 9 times | Use a different heading and image for every block on a page |
| 19 | M | One orange, plus dark and light grey | A blue "Shop now" button on the hub promo, pastel yellow, blue, pink, green and purple category tiles, and a second red-orange button | Remove every colour that is not in the Radios palette |
| 20 | M | Banners are clipped cleanly | The "Sound for your working day" banner shows an orange strip and half a circle at the right edge, which is the next slide or an arrow sticking out | Add `overflow: hidden` to the carousel track and check the right edge at 1366 px |
| 21 | M | The testimonial section has customer cards with stars and an avatar | The eyebrow reads "Our point of view · Store quotes, not customer reviews", an internal note that shoppers can see | Remove the internal wording. Use real reviews, or drop the section |
| 22 | M | A brand carousel with logos | "Explore every family" shows family names, not brands, with a grey browser scrollbar under it, and the last item is cut off ("Microphone") | Show real brand names from the catalogue as wordmarks, hide the scrollbar, and use arrows or autoplay |
| 23 | L | Recently viewed is hidden when there is nothing to show | An empty "Recently viewed" box with "The products you open will appear here." on the first visit | Hide the section when the list is empty |

### Footer

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 24 | M | The newsletter band has space before the footer starts | The orange newsletter band touches the footer, and the column headings sit right under it with no top padding | Add top padding to the footer |
| 25 | M | 4 balanced columns plus contact details | The "Shop by family" column lists about 25 links in one column, so the footer is very tall and lopsided | Show the top 6 to 8 families and a "View all" link, or split the list into two columns |
| 26 | L | The bottom bar has payment icons and links | The bottom bar shows only "© 2026 Accessories" | Add payment icons, social icons and policy links |

### Collection page (`/collections/keyboards`)

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 27 | M | A grey page title band with a breadcrumb | No title band. The breadcrumb and title sit loose under the nav | Add the title band |
| 28 | H | Sidebar widgets sit in boxes, each with a title and an orange underline. Sort is in the top toolbar | A plain unstyled list of links. "Sort by" is a browser-default select under the category list. The checkboxes and price inputs are browser defaults | Style the sidebar widgets, move Sort to the toolbar next to Grid / List, and style the form controls |
| 29 | L | — | "Prices in USD. Tax calculated at checkout." sits in the toolbar | Move it to the cart |

### Product page (`/products/hyperx-cloud-iii`)

| # | Sev | Radios | Our store | Fix |
| --- | --- | --- | --- | --- |
| 30 | H | Price as coloured text, with the old price crossed out | Price inside a solid orange box with black text | Show the price as text |
| 31 | M | "SKU: …" with a label | The bare ASIN "B0C3B5Z56D" with no label | Add the "SKU:" label, or hide the SKU |
| 32 | H | Real description | "HyperX headsets for a desk. Listed detail: 53 mm. Also noted: 10 mm. Further detail: 3.5 mm. Grouped with headsets." | Generate descriptions from the cleaned bullets. Never print "Listed detail" or "Also noted" |
| 33 | H | Specification rows with correct labels | Every row is labelled "Size" (53 mm, 10 mm, 3.5 mm) | Label each spec correctly (driver size, cable length, jack) or drop the row |
| 34 | M | Tabs (Description, Additional information, Reviews) under the gallery, full width | "Shipping / Returns / Warranty" as tiny links under the thumbnails, and "No reviews yet." floating on its own | Build proper tabs |
| 35 | M | Quantity and Add to cart on one row, then wishlist and compare, then category, tags and share | A big separate quantity block above a full-width pill button, with no wishlist or meta row | Follow the Radios purchase panel layout |
| 36 | M | — | Prices show "USD", but the brief says Australia, AUD, GST included. This was checked from a non-AU visitor, so Shopify Markets may be converting | Confirm the store currency and the AU market. Show "AUD" or "$" with GST included |

### Mobile, 360 px

| # | Sev | Problem | Fix |
| --- | --- | --- | --- |
| 37 | H | No usable search on mobile. The search input is squeezed to 30 px wide inside the menu bar, so it cannot be seen | Add a search icon that opens a full-width search field |
| 38 | L | The "Menu ⌄" arrow is a text character and sits too low | Use an SVG chevron that is vertically centred |
| 39 | M | The slider arrows on the "Focus on what you hear" panel cover the text and the spec list | Move the arrows below the panel on mobile |
| 40 | L | A grey scrollbar line shows under the category scroller | Hide the scrollbar and use dots |
| 41 | L | 15 of 56 images on the home page have no alt text | Add alt text, or `alt=""` for decorative images |

## Rules for the agents from now on

These are the small-detail rules the agents keep missing. They were added to the [storefront parity checklist](storefront-parity-checklist.md).

1. **One design system.** When a reference theme is given, its font, colours, radius and component shapes replace our own design plan. Do not keep Jost, pills, pastels or other parts of an old plan.
2. **Compare element by element, side by side.** For each section at 1366 and 360 px, compare the font, size, weight, colour, radius, border, spacing, icons, badges and alignment. "The section exists" is not a pass.
3. **No repeats on one page.** No heading, eyebrow or main image may appear twice on the same page.
4. **Read every generated text before it ships.** Spec labels must fit the product type. No "Listed detail" or "Also noted". No internal notes that shoppers can see.
5. **Use only the reference palette.** Any colour not in the reference tokens is a fail.
6. **Check the edges.** Carousels need `overflow: hidden`. Browser scrollbars stay hidden. Empty sections are hidden. Menus have no duplicate items.
7. **Check mobile separately.** Search must be visible and usable. Icons must be SVG, not text characters. Arrows must not cover content.
8. **Style the form controls.** No browser-default select, checkbox or number input on a page.

## Prompt for NAVO (ready to paste)

```text
Revise the draft/live theme "Accessories Ticket" (now 1.3.1) on e6k1bc-u2.myshopify.com. The board compared it with the Radios v1.0.5 reference and it still does not look like Radios. The structure is close; the mistakes are in small design and UI details. Do not re-scrape, keep the products and collections, keep the theme draft-first and do not publish without my approval.

Read the full list first: the attached storefront-review-2026-12-16-accessories-vs-radios.md (41 numbered findings). Fix every finding marked H, then M, then L.

The main points:
1. One design system: Radios only. Inter for all text (no Jost). Radius 3–5 px on buttons and inputs (no pills). Only #FF8717 orange, dark #121416 and light grey #F6F6F6/#F4F5F8 with #E5E5E5 borders. Remove the blue button, the pastel tiles and the second red-orange.
2. Header like Radios: light top bar, search with a category select and a square orange button, icons with count bubbles in the header row, a full-width dark nav bar with category links and icons, and a mega menu in columns by family (no duplicate Keyboards / Keyboards & mice).
3. Hero on a light background (white product photos must not sit as white boxes on black), with the side "top product" card and thumbnails. Fixed image box so slides do not jump.
4. Add the missing info strip, the tabbed product section and the countdown deal banner.
5. Product cards like Radios: no boxed cards, dividers, true NEW/SALE badges, no repeated brand line, and a spec line only when the label fits the product type.
6. No repeated headings, eyebrows or images on one page. Remove "Store quotes, not customer reviews". Hide Recently viewed when it is empty. Brand strip with real brands, no visible scrollbar.
7. Product page: price as text, "SKU:" label, real descriptions (no "Listed detail / Also noted"), correct spec labels (not all "Size"), proper Description/Info/Reviews tabs, qty + Add to cart on one row.
8. Mobile 360 px: a working search (it is 30 px wide now), SVG chevron, slider arrows not covering text.
9. Confirm the store shows AUD with GST included for Australia.

Q/A must compare our page and the Radios reference side by side at 1366 and 360 px, element by element (font, size, colour, radius, border, spacing, icons, badges), and mark each of the 41 findings pass or fail with a screenshot. "The section exists" is not a pass. Version the theme 1.4.0. One short final report with the preview link and the 41-line pass/fail table.
```
