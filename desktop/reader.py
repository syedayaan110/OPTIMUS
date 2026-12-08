"""Low-power, no-execution text reader used when a browser binary is unavailable."""
from html.parser import HTMLParser


class Reader(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.hidden = self.main = self.title = 0
        self.body_parts, self.main_parts, self.title_parts = [], [], []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "template", "noscript", "iframe", "svg"}:
            self.hidden += 1
        if tag in {"article", "main"}:
            self.main += 1
        if tag == "title":
            self.title += 1

    def handle_endtag(self, tag):
        if tag in {"script", "style", "template", "noscript", "iframe", "svg"}:
            self.hidden = max(0, self.hidden - 1)
        if tag in {"article", "main"}:
            self.main = max(0, self.main - 1)
        if tag == "title":
            self.title = max(0, self.title - 1)

    def handle_data(self, data):
        if self.hidden:
            return
        words = " ".join(data.split())
        if words:
            if self.title:
                self.title_parts.append(words)
            else:
                self.body_parts.append(words)
                if self.main:
                    self.main_parts.append(words)

    def result(self):
        return " ".join(self.title_parts)[:200] + "\n" + " ".join(self.main_parts or self.body_parts)[:2400]


def plain_article(html):
    parser = Reader()
    parser.feed(html)
    parser.close()
    return parser.result()
