# Storefront review: Accessories store vs the Radios reference

- Date: 2026-12-16. **Corrected the same day**: the reference is the live demo's **Home 1**.
- Destination: https://e6k1bc-u2.myshopify.com/ (live theme "Accessories Ticket 1.3.0", schema 1.3.1)
- Reference: the live Radios demo, https://themexriver.com/wp/radios/?storefront=envato-elements, which opens **Home 1**. Its fonts, colours, sizes and radii were measured in the browser on the live page.
- Viewports checked: 1366 px desktop and 360 px mobile. Pages: home, `/collections/keyboards`, `/products/hyperx-cloud-iii`.

## Correction

The first version of this review compared the store with Radios **Home 3**. That was taken from the theme's preview picture and its CSS file, because the live demo did not load at the time. The user's reference link opens **Home 1**, which is a different design:

- Home 1 uses **Jost** headings and **pill buttons** (50 px radius). The first version called both mistakes. They are correct.
- Home 1 has a **dark** top bar, a round search box, a white rounded menu bar with an orange ring, a dark hero, pastel category tiles, boxed product cards with a brand row, and a red-orange "We are ready to help" band above the footer. The first version asked for the opposite of most of these.

Each finding below now has a status:

- **Kept**: still a mistake against Home 1.
- **Revised**: still a mistake, but the fix is different.
- **Withdrawn**: the store already matches Home 1. **Do not change it. If it was already changed because of the first version, change it back.**

## Summary

The store's overall look is closer to Home 1 than the first version said. The real mistakes are small details: repeated headings and images, machine-written text, wrong spec labels, a white photo box on the dark hero, duplicate menu items, empty or broken sections, and mobile problems.

Most of these come from three habits:

1. **QA checked that a section exists, not that it looks the same.** Nobody compared the reference and the store side by side, element by element.
2. **Machine-written text went out without review.** Spec labels, card spec lines, descriptions and eyebrow lines are generated and often make no sense.
3. **No checks for edge cases.** These include empty sections, carousel overflow, visible scrollbars, the mobile search and duplicate menu items.

## Reference tokens (measured on Radios Home 1)

| Token | Radios Home 1 | Our store |
| --- | --- | --- |
| Body font | Inter 14 px, `#5F5D5D` | Inter (correct) |
| Heading font | Jost 700, `#282828` | Jost 700 (correct) |
| Section title | Uppercase Inter 14/600 orange line, then a centred Jost 50/700 title | Same pattern (correct) |
| Primary colour | `#FF8717` orange | correct |
| Second accent | `#FF541F` red-orange (help band, timers, wide-banner tags) | present (correct) |
| Other colours | Yellow `#FED700` (stars, hot tag), green `#5ACE86` (% tag), blue `#1558E5` (promo button), pastel tiles `#FFFEE9`, `#F1F5F9`, `#FFEAEC`, `#E9FFEB`, `#F8F1F9` | present (correct) |
| Buttons | Pills, 50 px radius, Jost 600 | Pills (correct) |
| Top bar | Dark `#11100D`, 47 px, date, orange social block, links on the right | correct |
| Product card | 1 px `rgba(0,0,0,.1)` border, 10 px radius, 15 px padding; orange border on hover | Rounded boxed card with a shadow (see 16) |
| Footer | Band `#FF541F`, main `#23292D`, bottom strip `#191E22` | Orange band, black footer (see 24 to 26) |

## Findings

Severity: **H** = visible on first look, fix first. **M** = noticeable. **L** = polish.

### Header

| # | Sev | Status | Radios Home 1 | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | — | Withdrawn | Dark top bar: date, then a solid orange block with social icons, links on the right | Black strip with an orange social block | None. This matches Home 1 |
| 2 | — | Withdrawn | Round grey search box (`#F3F3F3`, 50 px radius) with a black round-ended button | Grey pill input with a round black button | None. This matches Home 1. (Inner pages of the demo use a category select and an orange button; that is optional) |
| 3 | — | Withdrawn | Support block (round phone icon, "Support" and "E-mail") on the right of the logo row; account, wishlist and cart as 40 px grey circles in the menu bar, with orange count bubbles | Support block, and grey circle icons in the nav | None. Only check that the phone and email in the support block are real |
| 4 | — | Withdrawn | White menu bar, 50 px radius, 68 px tall, with an orange ring behind it, overlapping the top of the hero | Floating white pill with an orange outline | None. This matches Home 1. Check the ring is even all round and the bar sits on the hero's top edge |
| 5 | M | Kept | All nav links are `#333330`, Jost 16/600 | "Shop" is grey, so it looks disabled | Give every nav item the same colour |
| 6 | H | Revised | Dropdowns from the menu bar | "Shop" opens one long alphabetical list of about 25 items with its own scrollbar, and it lists both "Keyboards" and "Keyboards & mice" | Group the dropdown by family (or split it into columns) with no inner scrollbar, and remove or merge the duplicate collections |
| 7 | L | Kept | No gap above the header while scrolling | The floating pill leaves a gap, so page content shows above it while scrolling | When the bar is sticky, give it a solid background strip behind it |
| 8 | L | Kept | The logo has an icon and a name | Plain text name | Keep a slot for an icon, even while the brand is not final |

### Hero slider

| # | Sev | Status | Radios Home 1 | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 9 | H | Revised | Dark textured background, image on the left, content on the right: orange tag pill, white Jost heading, price, orange pill button, bar-shaped dots | Black background, but the white-background product photo sits on it as a hard white rectangle | Keep the dark background. Put each photo on a white circle (or use cut-out photos) so no square white box shows |
| 10 | — | Withdrawn | Jost 700, 55 px, white | Jost Bold 55 px | None. This matches Home 1 |
| 11 | — | Withdrawn | Orange pill button, 12 px × 38 px padding | Orange pill buttons | None. This matches Home 1 |
| 12 | M | Kept | Fixed image area | Each slide has a different image size (a narrow microphone, a wide hub), so the layout jumps between slides. During a slide change, two dots were lit at once | Use a fixed-size image area with `object-fit: contain`, and keep exactly one active dot |

### Home sections

| # | Sev | Status | Radios Home 1 | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 13 | — | Withdrawn | No info strip under the hero; the next section is the round category tiles | No info strip | None. Home 1 has no info strip |
| 14 | — | Withdrawn | Centred uppercase orange line, then a big centred Jost title | Small orange eyebrow and a big centred Jost heading | None. This matches Home 1. Only the repeated wording is a problem (see 18) |
| 15 | M | Revised | No tabbed section. Countdowns appear as small red-orange "End in" tags on the "Your online store" panels | No countdowns | Tabs are not needed. Add countdown tags only where a real offer end date exists, and hide them after it passes |
| 16 | M | Revised | Card: 1 px light border, 10 px radius, no shadow. Jost 18/700 title, Jost 21/700 price with the old price crossed out, then a row with a small round brand mark and the brand name, and a green "% off" tag on sale items. On hover the border turns orange and three round buttons (cart, view, wishlist) appear over the image | Rounded boxed cards with a shadow, no badges, no stars | Use a thin border instead of the shadow and add the orange hover border and hover buttons. Keep the brand row (Home 1 has it). Show the % tag and stars only when true |
| 17 | H | Kept | — | The spec line under card titles often makes no sense: "300 mAh" on a keyboard, "6 TB" on a drive enclosure, "Adjustable", "Headset with mic" | Show a spec only when its label matches the product type. Otherwise show nothing |
| 18 | H | Kept | Each banner has its own message | Repeated headings: "One hub. More possibilities." 4 times, "Focus on what you hear" 3 times, "Docks" 3 times, "Make yourself heard" 2 times. The same headset photo appears in the hero, a panel and banners. The eyebrow "For your everyday desk" appears 9 times | Use a different heading, eyebrow and image for every block on a page |
| 19 | — | Withdrawn | Orange, red-orange, yellow, green, blue and pastel tiles are all part of Home 1 | Blue button, pastel tiles, second red-orange | None. Use them only in the places Home 1 uses them (see the token table) |
| 20 | M | Kept | Carousels are clipped cleanly | The "Sound for your working day" banner shows an orange strip and half a circle at the right edge, which is the next slide or an arrow sticking out | Clip the carousel track and check the right edge at 1366 px |
| 21 | M | Kept | Customer quotes: round photo, yellow stars, name, role, quote | The eyebrow reads "Our point of view · Store quotes, not customer reviews", an internal note that shoppers can see | Remove the internal wording. Use real customer quotes, or hide the section |
| 22 | M | Kept | A boxed strip of brand logos | "Explore every family" shows family names, not brands, with a grey browser scrollbar under it, and the last item is cut off ("Microphone") | Show real brand names from the catalogue, hide the scrollbar, and use arrows or autoplay |
| 23 | L | Kept | Recently viewed is hidden when there is nothing to show | An empty "Recently viewed" box with "The products you open will appear here." on the first visit | Hide the section when the list is empty |

### Footer

| # | Sev | Status | Radios Home 1 | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 24 | M | Revised | A red-orange `#FF541F` "We are ready to help" band, then the footer `#23292D` with 50 px top padding. Column titles Jost 22/600 with a short red-orange line under them; links in rows with a thin divider and an arrow | Orange newsletter band touching a black footer, column headings right under it | Use `#FF541F` for the band and `#23292D` for the footer, add top padding, and style the titles and link rows as described |
| 25 | M | Kept | 4 balanced columns | The "Shop by family" column lists about 25 links in one column, so the footer is very tall and lopsided | Show the top 6 to 8 families and a "View all" link, or split the list into two columns |
| 26 | L | Kept | Bottom strip `#191E22` with copyright, round white social icons and payment icons | The bottom bar shows only "© 2026 Accessories" | Add payment icons and social icons |

### Collection page (`/collections/keyboards`)

| # | Sev | Status | Radios demo shop page | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 27 | M | Kept | A page title band with a breadcrumb | No title band. The breadcrumb and title sit loose under the nav | Add the title band |
| 28 | H | Kept | Sidebar widgets with titles; products in a grid of square cells with 1 px `#E5E5E5` borders; Sort in the top toolbar | A plain unstyled list of links. "Sort by" is a browser-default select under the category list. The checkboxes and price inputs are browser defaults | Style the sidebar widgets, move Sort to the toolbar next to Grid / List, and style the form controls |
| 29 | L | Kept | — | "Prices in USD. Tax calculated at checkout." sits in the toolbar | Move it to the cart |

### Product page (`/products/hyperx-cloud-iii`)

| # | Sev | Status | Radios demo product page | Our store | Fix |
| --- | --- | --- | --- | --- | --- |
| 30 | H | Kept | Price as text, with the old price crossed out | Price inside a solid orange box with black text | Show the price as text |
| 31 | M | Kept | "SKU: …" with a label, then categories | The bare ASIN "B0C3B5Z56D" with no label | Add the "SKU:" label, or hide the SKU |
| 32 | H | Kept | Real description | "HyperX headsets for a desk. Listed detail: 53 mm. Also noted: 10 mm. Further detail: 3.5 mm. Grouped with headsets." | Generate descriptions from the cleaned bullets. Never print "Listed detail" or "Also noted" |
| 33 | H | Kept | Specification rows with correct labels | Every row is labelled "Size" (53 mm, 10 mm, 3.5 mm) | Label each spec correctly (driver size, cable length, jack) or drop the row |
| 34 | M | Kept | Tabs (Description, Additional information, Reviews) under the gallery, full width | "Shipping / Returns / Warranty" as tiny links under the thumbnails, and "No reviews yet." floating on its own | Build proper tabs |
| 35 | M | Kept | Quantity box and an orange uppercase "ADD TO CART" on one row, then the meta rows | A big separate quantity block above a full-width button, with no wishlist or meta row | Put quantity and Add to cart on one row, then wishlist, SKU and category |
| 36 | M | Kept | — | Prices show "USD", but the brief says Australia, AUD, GST included. This was checked from a non-AU visitor, so Shopify Markets may be converting | Confirm the store currency and the AU market. Show "AUD" or "$" with GST included |

### Mobile, 360 px

| # | Sev | Status | Problem | Fix |
| --- | --- | --- | --- | --- |
| 37 | H | Kept | No usable search on mobile. The search input is squeezed to 30 px wide inside the menu bar, so it cannot be seen | Show a full-width search field under the logo, or a search icon that opens one |
| 38 | L | Kept | The "Menu ⌄" arrow is a text character and sits too low | Use an SVG chevron that is vertically centred |
| 39 | M | Kept | The slider arrows on the "Focus on what you hear" panel cover the text and the spec list | Move the arrows below the panel on mobile, or hide them and allow swiping |
| 40 | L | Kept | A grey scrollbar line shows under the category scroller | Hide the scrollbar |
| 41 | L | Kept | 15 of 56 images on the home page have no alt text | Add alt text, or `alt=""` for decorative images |

Totals: 27 kept, 5 revised (6, 9, 15, 16, 24), 9 withdrawn (1, 2, 3, 4, 10, 11, 13, 14, 19).

## Rules for the agents from now on

These are the small-detail rules the agents keep missing. They are in the [storefront parity checklist](storefront-parity-checklist.md).

1. **Use the exact reference page.** Themes ship several home layouts. Take the design from the page the user linked (here Radios Home 1), not from a preview picture or another variant.
2. **One design system.** The reference page's fonts, colours, radius and component shapes replace our own design plan. Do not add anything the reference page does not use.
3. **Compare element by element, side by side.** For each section at 1366 and 360 px, compare the font, size, weight, colour, radius, border, spacing, icons, badges and alignment. "The section exists" is not a pass.
4. **No repeats on one page.** No heading, eyebrow or main image may appear twice on the same page.
5. **Read every generated text before it ships.** Spec labels must fit the product type. No "Listed detail" or "Also noted". No internal notes that shoppers can see.
6. **Check the edges.** Carousels clip their overflow. Browser scrollbars stay hidden. Empty sections are hidden. Menus have no duplicate items. White-background photos never sit as hard boxes on a dark background.
7. **Check mobile separately.** Search must be visible and usable. Icons must be SVG, not text characters. Arrows must not cover content.
8. **Style the form controls.** No browser-default select, checkbox or number input on a page.

## Prompt for NAVO (ready to paste)

```text
CORRECTION to WES-122 (Accessories vs Radios review). The first review compared the store with the wrong Radios page (Home 3). The reference is the live demo's Home 1: https://themexriver.com/wp/radios/?storefront=envato-elements. The corrected review is doc/storefront-review-2026-12-16-accessories-vs-radios.md in the repo (git pull first). Every finding now says Kept, Revised or Withdrawn.

Most important: Home 1 uses Jost headings, pill buttons (50 px radius), a dark top bar with an orange social block, a round search box, a white rounded menu bar with an orange ring, a dark hero, pastel category tiles, boxed product cards with a brand row, and a red-orange #FF541F help band above a #23292D footer. Do NOT switch the store to Inter headings, square buttons, a light top bar, a light hero or a single orange palette. If any of that was already changed because of the first review, change it back.

Still to fix (Kept or Revised): 5, 6, 7, 8, 9, 12, 15, 16, 17, 18, 20 to 41. The biggest: no repeated headings, eyebrows or images on one page (18); spec lines and spec labels that fit the product (17, 33); no "Listed detail / Also noted" text (32); white photo boxes on the dark hero (9); duplicate Keyboards menu items (6); thin-border cards with orange hover instead of shadows (16); price as text on the product page (30); a working mobile search (37).

Withdrawn, leave as they are: 1, 2, 3, 4, 10, 11, 13, 14, 19.

For a visual reference only, there is an unpublished theme "Rayyan" (#193660813679) on the same store built to Home 1: https://e6k1bc-u2.myshopify.com?preview_theme_id=193660813679. Do not edit, publish or delete it.

Keep the work draft-first and do not publish without my approval. Q/A compares our page with Home 1 side by side at 1366 and 360 px, element by element, and marks each Kept and Revised finding pass or fail with a screenshot. One short final report with the preview link and the pass/fail table.
```
