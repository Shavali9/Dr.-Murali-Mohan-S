#!/usr/bin/env python3
"""Copy the reviews shown on Dr. Murali's LinQMD profile into site/index.html.

A stand-in until the LinQMD reviews plugin is connected. Run again to refresh.
Reviews are taken in the profile's own order, with its own preview text, unedited.
"""
import html, pathlib, re, urllib.request

PROFILE = "https://www.linqmd.com/doctor/neurosurgery-bangalore-murali-mohan-s"
PAGE = pathlib.Path(__file__).parent / "site" / "index.html"

request = urllib.request.Request(PROFILE, headers={"User-Agent": "Mozilla/5.0"})
source = urllib.request.urlopen(request, timeout=30).read().decode("utf-8", "ignore")


def plain(fragment):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", fragment)).split())


def first(pattern, text):
    match = re.search(pattern, text, re.S)
    return plain(match.group(1)) if match else ""


summary = re.search(r"([0-9.]+)/5 \((\d+) reviews\)", source)
cards = []
for card in source.split('class="review-card"')[1:]:
    name = first(r"<h4>(.*?)</h4>", card)
    text = first(r'class="review-text-preview">(.*?)</div>', card)
    if not (name and text):
        continue
    when = first(r"</h4>\s*<p>(.*?)</p>", card)
    stars = card.split('class="card-content"')[0].count("★")
    full = first(r'class="review-text-full"[^>]*>(.*?)</div>', card)
    more = "…" if len(full) > len(text) else ""
    via = "Google" if 'class="google-logo"' in card else "LinQ"
    esc = html.escape
    cards.append(f'''      <blockquote>
        <p class="stars" aria-label="{stars} out of 5 stars">{"★" * stars}</p>
        <p>{esc(text)}{more}</p>
        <footer><b>{esc(name)}</b> · {esc(when)} · {via} review</footer>
      </blockquote>''')

if not (summary and cards):
    raise SystemExit("No reviews found; the profile page may have changed. Nothing was edited.")

block = f'''<!-- reviews:start -->
    <p class="score"><b>{summary[1]}</b> out of 5, from {summary[2]} reviews</p>
    <div class="reviews" data-linqmd-plugin="google-reviews">
{chr(10).join(cards)}
    </div>
    <p class="links"><a href="{PROFILE}">Read full reviews on LinQMD</a></p>
    <!-- reviews:end -->'''

page = PAGE.read_text()
page, found = re.subn(r"<!-- reviews:start -->.*?<!-- reviews:end -->", lambda _: block, page, flags=re.S)
if not found:
    raise SystemExit("Review markers are missing from index.html. Nothing was edited.")
PAGE.write_text(page)
print(f"Added {len(cards)} reviews ({summary[1]}/5 from {summary[2]}).")
