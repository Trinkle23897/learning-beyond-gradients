import argparse
import re
from datetime import date
from html import escape, unescape
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent
EN_MD = ROOT / "learning-beyond-gradient.en.md"
ZH_MD = ROOT / "learning-beyond-gradient.md"
HTML_PATH = ROOT / "learning-beyond-gradient.html"
SITE = ROOT / "site"
DATE = date(2026, 5, 7)
PAGE_TITLE_EN = "Learning Beyond Gradients"
PAGE_URL = "https://trinkle23897.github.io/learning-beyond-gradients/"
SOCIAL_IMAGE_URL = f"{PAGE_URL}ig_0c2dd0d2f07176560169fbc256930481969d3c6ba3316d5486.png"
SOCIAL_IMAGE_WIDTH = 1672
SOCIAL_IMAGE_HEIGHT = 941


HEADING_RE = re.compile(r"<h([234])>(.*?)</h\1>")
TAG_RE = re.compile(r"<[^>]+>")
ASCII_WORD_RE = re.compile(r"[A-Za-z0-9]+")
CJK_SLUG_HINTS = (
    ("中间节点", "intermediate-nodes"),
    ("默认", "default"),
    ("策略", "policy"),
    ("分回放", "point-replay"),
)


def heading_text(fragment: str) -> str:
    return unescape(TAG_RE.sub("", fragment)).strip()


def unique_id(base: str, used: set[str]) -> str:
    candidate = base
    suffix = 2
    while candidate in used:
        candidate = f"{base}-{suffix}"
        suffix += 1
    used.add(candidate)
    return candidate


def heading_id(text: str, lang: str, index: int, used: set[str]) -> str:
    match = re.match(r"^((?:\d+|[A-Z])(?:\.\d+)*)(?:\.|\s)", text)
    if match:
        base = f"{lang}-section-{match.group(1).lower().replace('.', '-')}"
    elif "Appendix" in text or text.startswith("附录"):
        base = f"{lang}-appendix"
    elif text in {"Disclaimer", "免责声明"}:
        base = f"{lang}-disclaimer"
    elif text in {"Acknowledgements", "致谢"}:
        base = f"{lang}-acknowledgements"
    elif text in {"Citation", "引用"}:
        base = f"{lang}-citation"
    else:
        base = f"{lang}-section-{index}"

    return unique_id(base, used)


def subsection_id(text: str, lang: str, index: int, used: set[str]) -> str:
    tokens = [match.group(0).lower() for match in ASCII_WORD_RE.finditer(text)]
    for phrase, replacement in CJK_SLUG_HINTS:
        if phrase in text:
            tokens.extend(replacement.split("-"))
    base = f"{lang}-{'-'.join(tokens)}" if tokens else f"{lang}-subsection-{index}"
    return unique_id(base, used)


def heading_with_link(level: int, inner: str, text: str, anchor: str) -> str:
    label = escape(f"Link to {text}", quote=True)
    return (
        f'<h{level} id="{anchor}">'
        f'<a class="section-link" href="#{anchor}" aria-label="{label}">#</a>'
        f"{inner}"
        f"</h{level}>"
    )


def add_heading_ids(article_html: str, lang: str) -> tuple[str, list[tuple[int, str, str]]]:
    entries: list[tuple[int, str, str]] = []
    used: set[str] = set()
    subsection_count = 0

    def replace(match: re.Match[str]) -> str:
        nonlocal subsection_count
        level = int(match.group(1))
        inner = match.group(2)
        text = heading_text(inner)
        if level == 4:
            subsection_count += 1
            anchor = subsection_id(text, lang, subsection_count, used)
            return heading_with_link(level, inner, text, anchor)

        anchor = heading_id(text, lang, len(entries) + 1, used)
        entries.append((level, text, anchor))
        return heading_with_link(level, inner, text, anchor)

    return HEADING_RE.sub(replace, article_html), entries


def render_article(path: Path, lang: str, layout: str, bilingual: bool) -> str:
    zh = lang == "zh"
    html = markdown.markdown(
        path.read_text(),
        extensions=["extra", "fenced_code", "tables", "sane_lists"],
        output_format="html5",
    )
    html, entries = add_heading_ids(html, lang)
    title = re.match(r"<h1>.*?</h1>", html)
    heading = title.group() if title else ""
    body = html[len(heading) :].lstrip()
    # The author credit lives in the metadata and citation, outside the prose.
    body = body.removeprefix(
        '<blockquote>\n<p><a href="https://trinkle23897.github.io/cv/">Jiayi Weng</a></p>\n</blockquote>'
    ).lstrip()
    text = heading_text(body)
    words = sum(1 if w.isascii() else len(w) for w in text.split())
    minutes = max(1, (words + 499) // 500 if zh else (words + 249) // 250)
    read_time = f"约 {minutes} 分钟" if zh else f"{minutes} min read"
    items = "\n".join(
        f'<li class="toc-level-{level}"><a href="#{anchor}">{escape(name)}</a></li>'
        for level, name, anchor in entries
    )
    switch = ""
    if bilingual:
        switch = (
            '<a class="switch-language" href="#en" lang="en">English</a>'
            if zh
            else '<a class="switch-language" href="#zh" lang="zh-CN">中文</a>'
        )
    return layout.format(
        lang=lang,
        locale="zh-CN" if zh else "en",
        hidden=" hidden" if zh and bilingual else "",
        heading=heading,
        date=DATE,
        read_time=read_time,
        views="次阅读" if zh else "views",
        contents="文章目录" if zh else "Contents",
        skip="跳到正文 ↓" if zh else "Skip to text ↓",
        switch=switch,
        items=items,
        body=body,
    )


def social_meta(title: str) -> str:
    safe_title = escape(title, quote=True)
    safe_url = escape(PAGE_URL, quote=True)
    safe_image = escape(SOCIAL_IMAGE_URL, quote=True)
    return f"""  <meta name="author" content="Jiayi Weng">
  <meta name="description" content="{safe_title}">
  <meta itemprop="name" content="{safe_title}">
  <meta itemprop="description" content="{safe_title}">
  <meta itemprop="image" content="{safe_image}">
  <link rel="image_src" href="{safe_image}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="{safe_title}">
  <meta property="og:title" content="{safe_title}">
  <meta property="og:description" content="{safe_title}">
  <meta property="og:url" content="{safe_url}">
  <meta property="og:image" content="{safe_image}">
  <meta property="og:image:width" content="{SOCIAL_IMAGE_WIDTH}">
  <meta property="og:image:height" content="{SOCIAL_IMAGE_HEIGHT}">
  <meta property="og:image:alt" content="{safe_title}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{safe_title}">
  <meta name="twitter:description" content="{safe_title}">
  <meta name="twitter:image" content="{safe_image}">
  <meta name="twitter:image:alt" content="{safe_title}">"""


def render_page(sources: dict[str, Path], dest: Path, title: str) -> None:
    before, layout, after = (SITE / "template.html").read_text().split("<!-- article -->")
    template = before + "__ARTICLES__" + after
    values = {
        "TITLE": escape(title),
        "URL": PAGE_URL,
        "LANG": "en" if "en" in sources else "zh-CN",
        "LANG_KEY": "learning_beyond_gradient_lang_v1",
        "META": social_meta(title),
        "STYLE": (SITE / "comments.css").read_text(),
        "EXTRA": "",
        "SCRIPT": (SITE / "comments.js").read_text(),
        "ARTICLES": "".join(
            render_article(path, lang, layout, len(sources) > 1) for lang, path in sources.items()
        ),
    }
    for key, value in values.items():
        template = template.replace("__" + key + "__", value)
    dest.write_text(template)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--single-md", type=Path)
    parser.add_argument("--single-html", type=Path)
    parser.add_argument("--title", default=PAGE_TITLE_EN)
    parser.add_argument("--lang", choices=["en", "zh"], default="zh")
    args = parser.parse_args()

    if args.single_md or args.single_html:
        if not args.single_md or not args.single_html:
            parser.error("--single-md and --single-html must be provided together")
        render_page({args.lang: args.single_md}, args.single_html, args.title)
        return

    render_page({"en": EN_MD, "zh": ZH_MD}, HTML_PATH, PAGE_TITLE_EN)


if __name__ == "__main__":
    main()
