# Google Search launch checklist

## Verify the production domain

1. Open [Google Search Console](https://search.google.com/search-console/) and add a **Domain** property for **reokiy.com**. If the property already exists, use it. A Domain property covers both the homepage and the commissions subdomain.
2. Copy the TXT value that Google gives you. Add it at the root of **reokiy.com** with your DNS provider, then click **Verify** in Search Console. Leave the record in DNS.
3. The deployment already serves a Google HTML verification file for an existing URL-prefix property. It can stay in place. Domain verification uses the DNS record. [Google ownership verification](https://support.google.com/webmasters/answer/9008080)

## Submit the pages

1. In Search Console, open **Sitemaps** and submit **https://reokiy.com/sitemap.xml**. It lists the homepage, commission shop, commission terms, and raffles page.
2. Open **URL Inspection**. Test **https://reokiy.com/** and **https://commissions.reokiy.com/** with **Test live URL**. If the pages are available to Google, choose **Request indexing** for each.
3. Check **Page indexing** and **Performance** later for Google's chosen canonical, indexing status, and search impressions. Crawl and indexing time vary. [Google sitemap instructions](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Request indexing](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)

## Deployment checks

- Use **https://reokiy.com** for **NEXT_PUBLIC_SITE_URL** and **https://commissions.reokiy.com** for the commissions canonical URL in Vercel Production. Link to those public addresses from profiles and announcements.
- Before requesting indexing, make sure the homepage shows the actual portfolio, maintenance mode is off, and any launch countdown has ended.
- Keep the 18+ labeling accurate. SafeSearch can filter explicit content even after the page is indexed. [Google guidance for explicit content](https://developers.google.com/search/docs/specialty/explicit/guidelines)
- In URL Inspection, investigate **noindex**, a crawl error, a different Google-selected canonical, or a redirect to maintenance before requesting indexing again.

## Checked on the live site

All four current sitemap URLs returned HTTP 200 and declared the intended canonical. The production robots.txt allows crawling of the public pages and points at the sitemap. The existing Google verification file returned HTTP 200. Verification inside the account and Google's indexing decisions require Search Console access.
