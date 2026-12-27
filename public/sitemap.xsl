<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>XML Sitemap — Gaon Ki Sugandh (Prayagraj)</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            background: #FFFDF6;
            color: #1A2421;
            margin: 0;
            padding: 32px 16px;
          }
          .wrap { max-width: 1080px; margin: 0 auto; }
          .hero {
            background: linear-gradient(135deg, #0C831F 0%, #085A15 100%);
            color: #fff;
            padding: 24px 28px;
            border-radius: 16px;
            box-shadow: 0 10px 30px rgba(12, 131, 31, 0.14);
            margin-bottom: 20px;
          }
          .hero h1 { margin: 0 0 6px; font-size: 24px; font-weight: 800; }
          .hero p { margin: 0; font-size: 13px; color: #E8F8EA; line-height: 1.5; }
          .badge {
            display: inline-block;
            margin-top: 12px;
            background: #F8CB46;
            color: #1A2421;
            font-weight: 800;
            font-size: 12px;
            padding: 5px 12px;
            border-radius: 999px;
          }
          .card {
            background: #fff;
            border: 1px solid #E5E7EB;
            border-radius: 14px;
            overflow-x: auto;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
          }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th {
            text-align: left;
            padding: 12px 16px;
            background: #F5FBF6;
            color: #085A15;
            font-weight: 700;
            border-bottom: 1px solid #D9EDE0;
            white-space: nowrap;
          }
          td {
            padding: 10px 16px;
            border-bottom: 1px solid #F1F5F9;
            vertical-align: middle;
          }
          tr:last-child td { border-bottom: none; }
          tr:hover td { background: #FAFDFB; }
          a { color: #0C831F; text-decoration: none; font-weight: 600; word-break: break-all; }
          a:hover { text-decoration: underline; }
          .img-count {
            display: inline-block;
            background: #EEF8F0;
            color: #085A15;
            font-size: 11px;
            font-weight: 700;
            padding: 2px 8px;
            border-radius: 999px;
          }
          .prio { font-weight: 700; color: #374151; }
          .muted { color: #6B7280; font-size: 12px; white-space: nowrap; }
          .foot { text-align: center; font-size: 12px; color: #6B7280; margin-top: 16px; }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="hero">
            <h1>Gaon Ki Sugandh — XML Sitemap</h1>
            <p>
              Search-engine sitemap for <strong>gaonkisugandh.in</strong> — Traditional &amp; natural Indian food store at
              7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh.
            </p>
            <span class="badge">
              <xsl:value-of select="count(sitemap:urlset/sitemap:url)"/> indexed URLs ·
              <xsl:value-of select="count(sitemap:urlset/sitemap:url/image:image)"/> images
            </span>
          </div>
          <div class="card">
            <table>
              <thead>
                <tr>
                  <th>URL</th>
                  <th>Images</th>
                  <th>Priority</th>
                  <th>Change Freq.</th>
                  <th>Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:urlset/sitemap:url">
                  <tr>
                    <td>
                      <a href="{sitemap:loc}">
                        <xsl:value-of select="sitemap:loc"/>
                      </a>
                    </td>
                    <td>
                      <xsl:if test="count(image:image) &gt; 0">
                        <span class="img-count">
                          <xsl:value-of select="count(image:image)"/>
                        </span>
                      </xsl:if>
                    </td>
                    <td class="prio"><xsl:value-of select="sitemap:priority"/></td>
                    <td class="muted"><xsl:value-of select="sitemap:changefreq"/></td>
                    <td class="muted"><xsl:value-of select="sitemap:lastmod"/></td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </div>
          <p class="foot">
            Generated for Google Search Console &amp; search crawlers ·
            <a href="https://www.gaonkisugandh.in/">Return to Gaon Ki Sugandh Store</a>
          </p>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
