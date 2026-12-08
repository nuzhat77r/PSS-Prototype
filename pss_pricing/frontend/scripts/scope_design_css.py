# Copies the CSS of the Pricing design prototypes (pricing_design_v3) into src/design/css/, scoped per page.
#
# Every prototype page is a standalone HTML file with its own <style> block (shell + page) followed by two
# theme blocks shared by all pages. Page rules are prefixed with `.dz-<Page>` (the class AppLayout puts on
# #app_container for the current route), html/body/:root rules are mapped onto that container, and keyframes
# are renamed per page, so each screen renders exactly as its prototype without clashing with the others.
# The shared theme blocks become theme.css (prefixed with `.dz-page`, imported last so it wins like it does
# in the prototypes).
#
# Usage (from frontend/): python scripts/scope_design_css.py "../../pricing_design_v3/Pricing Design Themed V3 Fixed"
import os
import re
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else '../../pricing_design_v3/Pricing Design Themed V3 Fixed'
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'design', 'css')


def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)


def parse(css):
    """Top-level (prelude, body) pairs; body is a string for rules, a list for @media/@supports."""
    i, out, n = 0, [], len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            break
        pre = css[i:j].strip()
        while pre.startswith('@') and ';' in pre:  # @import / @charset statements before a block
            k = pre.find(';')
            out.append((pre[:k + 1], None))
            pre = pre[k + 1:].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        body = css[j + 1:k - 1]
        out.append((pre, parse(body) if re.match(r'@(media|supports)', pre) else body.strip()))
        i = k
    return out


ROOT_RE = re.compile(r'^(html|body|:root)((?:[.#\[:][^\s>+~]*)?)')


def scope_selector(sel, scope, root_extra=''):
    sel = sel.strip()
    if not sel:
        return sel
    # :root[data-theme=...] blocks: the attribute stays on <html> (set by the theme picker); the variables land on
    # the container, where they must out-rank the page's own plain `:root` defaults (as in the prototypes).
    m = re.match(r'^(:root\[[^\]]+\])\s*(.*)$', sel)
    if m:
        rest = m.group(2)
        return f'{m.group(1)} {scope_selector(rest, scope, root_extra) if rest else scope}'
    if sel.startswith('#app_container'):
        return f'#app_container{scope}' + sel[len('#app_container'):]
    m = ROOT_RE.match(sel)
    if m:
        tail = sel[m.end():]
        qual = m.group(2)
        # `body.x` / `html:hover` qualifiers apply to the container itself
        return f'{scope}{qual}{tail}'
    if sel == '*' or sel.startswith('*'):
        return f'{scope}, {scope} {sel}' if sel == '*' else f'{scope} {sel}'
    return f'{scope} {sel}'


def emit(rules, scope, kf_map):
    out = []
    for pre, body in rules:
        if body is None:
            if not pre.startswith('@import') and not pre.startswith('@charset'):
                out.append(pre)
            continue
        if isinstance(body, list):
            out.append(f'{pre} {{\n{emit(body, scope, kf_map)}\n}}')
        elif pre.startswith('@keyframes') or pre.startswith('@-webkit-keyframes'):
            name = pre.split()[1]
            out.append(f'@keyframes {kf_map.get(name, name)} {{{body}}}')
        elif pre.startswith('@font-face') or pre.startswith('@page'):
            out.append(f'{pre} {{{body}}}')
        else:
            sels = ', '.join(scope_selector(s, scope) for s in split_selectors(pre))
            out.append(f'{sels} {{{rename_animations(body, kf_map)}}}')
    return '\n'.join(out)


def split_selectors(pre):
    parts, depth, cur = [], 0, ''
    for ch in pre:
        if ch in '([':
            depth += 1
        elif ch in ')]':
            depth -= 1
        if ch == ',' and depth == 0:
            parts.append(cur)
            cur = ''
        else:
            cur += ch
    parts.append(cur)
    return [p for p in (x.strip() for x in parts) if p]


def rename_animations(body, kf_map):
    if not kf_map:
        return body

    def fix(m):
        val = m.group(2)
        for old, new in kf_map.items():
            val = re.sub(rf'(?<![\w-]){re.escape(old)}(?![\w-])', new, val)
        return m.group(1) + val
    return re.sub(r'(animation(?:-name)?\s*:)([^;]*)', fix, body)


def main():
    os.makedirs(OUT, exist_ok=True)
    pages, theme = [], None
    for f in sorted(os.listdir(SRC)):
        if not f.endswith('.html'):
            continue
        page = f[:-5]
        html = open(os.path.join(SRC, f), encoding='utf-8').read()
        blocks = [strip_comments(b) for b in re.findall(r'<style[^>]*>(.*?)</style>', html, flags=re.S)]
        page_css, theme_css = '\n'.join(blocks[:-2]), '\n'.join(blocks[-2:])
        theme = theme or theme_css
        rules = parse(page_css)
        names = set(re.findall(r'@(?:-webkit-)?keyframes\s+([\w-]+)', page_css))
        kf_map = {n: f'dz-{page}-{n}' for n in names}
        scope = f'.dz-{page}'
        css = f'/* Generated by scripts/scope_design_css.py from {f}. Do not edit by hand. */\n' + emit(rules, scope, kf_map) + '\n'
        open(os.path.join(OUT, f'{page}.css'), 'w', encoding='utf-8').write(css)
        pages.append(page)
    theme_out = '/* Generated by scripts/scope_design_css.py: the theme blocks shared by every prototype page. */\n'
    theme_out += emit(parse(theme), '.dz-page', {}) + '\n'
    open(os.path.join(OUT, 'theme.css'), 'w', encoding='utf-8').write(theme_out)
    index = ['// Generated by scripts/scope_design_css.py. Page styles first, the shared theme last (it overrides them).']
    index += [f"import './{p}.css'" for p in pages] + ["import './theme.css'", '']
    open(os.path.join(OUT, 'index.ts'), 'w', encoding='utf-8').write('\n'.join(index))
    print(f'{len(pages)} pages -> {os.path.normpath(OUT)}')


if __name__ == '__main__':
    main()
