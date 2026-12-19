---
name: storefront-build
description: Build or QA a Shopify storefront that must match a reference site. Lock the exact reference page, measure its tokens, show only true store content, compare side by side at 1366 and 375 px (hover and motion too), check every claim and link, push safely and report.
key: paperclipai/optional/commerce/storefront-build
recommendedForRoles:
  - engineer
  - designer
  - qa
tags:
  - shopify
  - storefront
  - theme
  - design
  - qa
---

# Storefront build: matching a reference design in Shopify

This is the method used to build the "Rayyan" theme so that it matches the Radios
**Home 1** demo. Use it for any Shopify theme that has to look like a reference site
or recreate an existing storefront.

- **Builders** follow the steps in order.
- **Reviewers (QA)** check the published storefront against the reference on their own,
  with [references/parity-checklist.md](references/parity-checklist.md).

The checklist says *what* to verify; this file says *how to work*, in order.

## When to use

- A task asks you to build, restyle or fix a Shopify theme to match a reference site,
  theme demo or design.
- A task asks you to migrate a storefront (for example WordPress to Shopify) and keep it
  looking and working the same.
- A task asks you to review or QA such a storefront.

## The rules that matter most

1. **Match the page the user linked, not a page you think is similar.** Many themes ship
   several home layouts. The first Radios review used Home 3 by mistake, and every token
   in it was wrong.
2. **Measure, don't guess.** Read sizes, colours, fonts, radius and container width from the
   live reference with the browser's computed styles. Write our own CSS from those numbers.
   Never copy the reference's CSS, images, icons, font files or text.
3. **Only true content.** Every claim on the storefront must be backed by a store page, a
   setting or the product data. If it isn't, hide the element rather than invent text.
   This covers free-shipping thresholds, return windows, "GST included", reviews,
   countdown end dates, phone numbers, email addresses and social links.
4. **"The section exists" is not a pass.** A section passes only when it looks like the
   reference at the same width, element by element, and moves like it too.
5. **Change store data through theme settings, never by deleting.** Hide leftover
   collections or product types with a theme setting. Do not delete them without approval.

## Step 1: Lock the reference

- Open the exact URL the user gave and set the window to 1366 × 900.
- List every section with its top offset and height, so you can scroll both sites to the
  same section later. Change the selector to fit the reference (this one is for an
  Elementor site):

  ```js
  [...document.querySelectorAll('.elementor-top-section, header, footer')]
    .map(e => { const r = e.getBoundingClientRect();
      return Math.round(r.top + scrollY) + ':' + Math.round(r.height) + ':' +
        (e.innerText || '').replace(/\s+/g, ' ').slice(0, 50); }).join('\n')
  ```

- Measure the content container width (Radios: 1200 px wide, 1170–1180 px of content).
  Measure fonts, sizes, colours, radius and borders for each component with
  `getComputedStyle`. Write the tokens down in your review notes before writing any code.
- Also open the reference's shop page and a product page. Inner pages often use a
  different header and layout from the home page. Radios uses a dark category bar on
  inner pages, a right-hand sidebar, three-column grids and boxed orange product tabs.

## Step 2: Take stock of what is real in the store

Do this before designing, because it decides what the theme is allowed to show.

| Check | How |
| --- | --- |
| Products and families | `/collections.json?limit=50` gives each handle and product count. Look for small leftover collections that duplicate a bigger one, such as `keyboards-mice` (9 products) next to `keyboards` (106). |
| Brands | Count vendors from `/products.json?limit=250&page=N`. Show only well-known brands that are really in the catalogue. |
| Pages and policies | Request every page and policy URL the theme links to, and check for a 200 status. A link to a 404 page fails. |
| Claims | Read the shipping, returns and contact pages. Write down what they actually promise. |
| Contact details | If the contact page has only placeholders, keep the phone, email and social links hidden. |
| Photos | Note which product photos are white-background squares and which main photos have odd shapes, such as tall infographic strips. |

Fetch slowly: the store returns HTTP 429 when a script sends many requests quickly. Make
the requests one at a time with a pause between them, or run `fetch()` inside an open
store tab.

## Step 3: Build section by section, in the reference order

- Make one Shopify section per reference section, in the same order, and keep the
  template close to the reference's spacing.
- Give every text, product, collection and image a setting, so the owner can change it
  without code. Defaults must never be fake: an empty quote list hides the testimonials
  section, an empty end date hides the countdown, and an empty phone hides that row.
- Keep the store name in one theme setting (`store_name`) and use it in the header,
  footer, page title and social tags. The Shopify shop name can stay as it is.
- Liquid traps that broke earlier builds:
  - `and`/`or` are evaluated right to left, so assign a variable first when you need a
    particular order.
  - A filter cannot sit inside another filter's argument. Assign the value first, then use
    the variable.
  - `contains` on a string also matches parts of words (`'hubs-docks' contains 'docks'`).
    Split a list into an array before using `contains`.

## Step 4: Make the product photos fit the design

When the reference shows products floating on dark and pastel backgrounds, white-square
product photos (such as Amazon photos) look like hard white boxes there. Fix it like this:

1. **Cut-outs.** For each product used in a hero, banner or slider, make a transparent PNG:
   - Flood-fill the near-white background from the image edges (tolerance about 22).
   - Close small gaps, soften the edge slightly and crop with a little padding.
   - Clear enclosed white holes, such as the space inside a headband or a laptop stand.
   - Shrink to 640 px and reduce to 256 colours, which keeps each file at 30–60 KB.

   Upload each one as a theme asset, for example `assets/cutout-bag.png`, and point the
   section's `cutout` setting at it. Check every cut-out on both a dark and a pastel
   background before you push it.
2. **Product cards.** Use the first photo with a normal shape (aspect ratio 0.6–2.2) and
   the next one for the hover swap. A tall infographic strip as the main photo otherwise
   shows as an empty white card.
3. **Air around the photo.** Inset the card image by about 9% inside its frame, as the
   reference does.

## Step 5: Compare side by side, and repeat until nothing is left

- Use two tabs at the same width: the reference and our store. Scroll both to the same
  section using the offsets from step 1, and capture the same region in each.
- Write every difference down before fixing anything. Earlier rounds found these:
  - the store name showing Shopify's "My Store 3"
  - the large slider sitting off-centre, with small photos
  - a missing fourth footer column
  - alphabetical no-name brands in the brand strip
  - duplicate categories in the search list
  - small banner photos faded to 30%
  - shop-page sidebar on the wrong side
  - underline tabs instead of boxed tabs
- Fix the list, push, then compare again. Do it at 1366 px and at 375 px, on the home page,
  a collection page and a product page.
- **Compare motion, not only still screenshots.** For each section, read the reference's
  CSS for `transition`, `transform`, `:hover` rules, `animation` and `background-attachment`,
  then check ours does the same:
  - how the slider moves (sideways or fade) and how its text comes in (direction, delay per line)
  - card hover (what covers the card, from which side, what buttons and labels appear)
  - category hover (lift, flip, zoom)
  - scroll effects (a fixed background behind a banner, fade-in sections or none)
  - carousels that move on their own, and arrows that show only on hover

  Hover each element and capture it mid-animation with a headless browser; a still
  full-page screenshot cannot show any of this.
- Watch the bottom of the section as well as the top. Lazy-loaded and fade-in content can
  look missing or faded in a screenshot. Wait about 2 seconds before you capture.

## Step 6: Check every claim and link

- Search the theme for promises: `grep -rn "Free shipping\|returns\|GST\|warranty" templates sections config`.
  Each one must match the store's own pages. In the Rayyan build, three product-page lines
  and the top-bar line were replaced:

  | Was | Now |
  | --- | --- |
  | Free shipping over $99 | Shipping cost is shown at checkout before you pay |
  | 30-day returns | Damaged, faulty or wrong item? We will help you return it |
  | GST included | Secure checkout by Shopify |
  | Top bar: free-shipping offer | Top bar: "Shipping information" |

- Spec lines: hide bare sizes such as "53 mm" or "300 mAh". Without a label they mean
  nothing, and they look wrong on the wrong product.
- Request every link on the page at a slow rate, and confirm that none goes to a 404.

## Step 7: Push and verify safely

- **New theme:** push it as an unpublished theme first. Publish only with the owner's
  approval, and keep the previous theme in the library as the rollback.
- **Live theme:** validate first, then push only the files you changed:

  ```sh
  shopify theme push --theme <id> --store <store> --path . --nodelete --allow-live --only <file> --only <file>
  ```

- **Which theme is live:** your browser may be showing a preview instead. Check from the
  command line:

  ```sh
  curl -s https://<store>/ | grep -o 'Shopify.theme = {[^}]*}'
  ```

  A browser that has opened a preview link keeps showing that preview theme. Add
  `?preview_theme_id=<id>` to the URL to choose which theme it shows.
- **After each push, check:**
  - `document.documentElement.scrollWidth` equals `innerWidth` at 375 px, so nothing
    spills sideways
  - the HTML contains no "Liquid error" text
  - the console shows no errors
  - the store name, page title and footer are correct

## Step 8: Report

Keep the report short. Include:
- the live or preview link
- what changed, section by section
- what was checked and at which widths (1366 and 375 px), including the motion checks
- what stays hidden until real content exists, such as contact details, social links,
  customer quotes and countdown dates
- data problems the theme cannot fix, such as thin product descriptions ("X is part of
  our Y range") and small leftover collections. These need work on the catalogue, not the
  theme.

A report that leaves out the widths or the motion checks is not finished.
