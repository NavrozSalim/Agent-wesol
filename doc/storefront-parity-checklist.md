# Storefront migration parity checklist

Use this for build and QA handoffs when recreating an existing storefront. The builder records evidence for the deployed storefront. The reviewer independently checks the reference and destination in a browser. Use the same product or SKU and viewport on both sites, and record the destination URL and theme version.

For the working method, in order (lock the reference, take stock of real store data, build, make product cut-outs, compare side by side, check claims and links, push safely), follow the [storefront build method](storefront-build-method.md).

| Check | What to verify |
| --- | --- |
| Banners and tile images | Inventory the reference hero, promotional banners, and category artwork. Scroll through the destination on desktop and mobile and check that all expected assets render, including lazy-loaded images. A text placeholder fails if the reference shows artwork. |
| Collection pages | Click every destination in the header, sport tiles, and category links. Verify the expected collection renders with products from the right category. A 404, a redirect to all products, or an empty collection that should contain products fails. |
| Product page scrolling | On the same product, scroll from the top past the gallery, purchase panel, and description on both sites. Compare when the gallery or purchase panel sticks and releases, what remains visible, and how the layout behaves on mobile. Capture a short recording when a still image cannot show the behavior. |
| Prices on product cards | Check sale prices, crossed-out prices, and savings amounts on the narrowest cards. Each currency amount must stay on one line, including its cents. The entire savings badge may move to another row if space is tight. Include long values such as $449.95 and $575.99. |
| Footer routes | Click each store, help, order tracking, policy, warranty, and company link in the footer. Verify the intended page and content load. A visible link, a generic fallback, or a successful HTTP response with the wrong content does not count. |

Record pass, fail, or blocked for each check, with URLs and screenshots or recordings where needed. For every miss, record the expected behavior, what actually happened, and who owns the next step. Creating a link in a theme does not create the Shopify collection or page it points to. If publishing, collection setup, or page creation needs an authorized store operator, leave that check blocked and retest the published storefront after the operator completes it.

For each category and footer route, record two separate results: **destination** and **template**. Start from the actual source tile, menu, or footer link and record both final URLs. Verify category hierarchy, product membership, and the placement of the breadcrumb relative to the header and collection hero. Use screenshots at matching desktop and mobile widths to compare page width, alignment, heading and section layout, forms, and any sidebars. Verify the key interaction on each route, such as FAQ expansion or contact form validation. A working link alone cannot pass template parity.

For IQ Commerce, start with the WordPress Softball tile destination `/gear/?sub=Softball+Bats` and compare it with the Shopify Softball collection reached from the same tile. Compare Help Centre, Track My Order, Shipping, Returns, Warranty, About, Contact, Privacy, and Terms individually. Preserve approved business rules and Shopify-specific behavior where they differ from WordPress, and call out those differences in QA.

## Small design details (design-reference builds)

When a reference theme or design is given, the reviewer compares each section at 1366 and 360 px, element by element. A section that exists but looks different fails. The [Accessories vs Radios review](storefront-review-2026-12-16-accessories-vs-radios.md) shows what goes wrong when only structure is checked.

| Check | What to verify |
| --- | --- |
| Right reference page | Many themes ship several home layouts. Before building or reviewing, confirm which demo page is the reference (the exact URL the user gave) and take the tokens from that page, not from the theme's preview picture or another home variant. For Radios, the reference is the live demo's Home 1. |
| One design system | The page uses only the reference page's fonts, colours, radius and component shapes. Our earlier design plan does not carry over: no font, radius, tile colour or accent that the reference page does not use. |
| Header and nav | The top bar, search, icon row, nav bar and menu match the reference layout. The menu has no duplicate items, and a large catalogue gets a menu grouped by family. Every nav item has the same colour. |
| Cards and badges | Product cards match the reference's frame, border, badges, ratings, price and brand row. Badges and % tags appear only when true. |
| Repeats | No heading, eyebrow or main image appears twice on one page. |
| Generated text | Spec labels fit the product type. Descriptions contain no template phrases such as "Listed detail" or "Also noted". Shoppers never see internal notes. |
| Edges and empty states | Carousels clip their overflow. Browser scrollbars are hidden. Empty sections are hidden. White-background photos never sit as hard boxes on a dark background. |
| Forms | No browser-default select, checkbox or number input is visible. Sort sits in the toolbar, as it does in the reference. |
| Mobile | Search is visible and usable at 360 px. Icons are SVG, not text characters. Arrows and controls do not cover content. |

Q/A reports a pass or fail for each numbered finding, with a screenshot, rather than one summary verdict.

## Product breadcrumbs and live theme handoff

- Check product and collection templates separately. IQ Commerce aligned the collection breadcrumb first, but the product breadcrumb still sat outside the product content container. Moving the product breadcrumb into that container aligned it with the gallery. The long product title then wrapped in the trail, so we removed the product-title crumb and its trailing separator while preserving the main H1.
- For the IQ Commerce storefront, expect Home / Balls / Sports Balls on the Yongnkids baseball product (SKU IQ-B0F323VNSH). Verify the breadcrumb shares the gallery’s left edge on desktop and mobile, every parent link opens the intended collection, and the main product heading remains visible. Check a product without a sport category as well, so the trail ends cleanly in both cases. Follow the approved reference for other stores.
- Use authenticated Shopify CLI access to pull the current live theme before editing. For this fix, the files were sections/main-product.liquid and assets/iq-guard.css. Publish only the affected files when authorized, then open the public product URL and verify the layout and links. A local ZIP or a preview is insufficient evidence of a live fix.
- Build the client ZIP from a fresh pull after live verification. Put Shopify theme directories at the archive root and verify archive integrity and the changed template. Track products, collections, pages, menus, and store settings separately and validate them on the destination before calling the migration complete.
