"""What If Studio — script.txt -> story.json.

A script is plain text: a header, then shots. Each shot is one "@" line (what we see) followed by the lines spoken
over it (narration, or `name: "dialogue"`). See SKILL.md for the full reference; in short:

    title: What If You Read Every Book Ever Written?
    minutes: 8
    voice: am_michael
    music: curious
    cast: you = hoodie #3b82f6 | mom = dress #e5577a hair=long | doc = scrubs hat=surgical acc=stethoscope

    ## The First Book
    @ library | you read happy | book_stack .72 n=9 | counter "BOOKS READ" 0>33582 | medium push
    What if you decided to read *every* book ever written?

Parts of an @ line are separated by "|" and recognised by their first word: the location comes first, then actors
(a cast name), props, overlays, fx, sound (sfx ...), a camera (wide/medium/close/... or a move) and a transition.
"""
import json, os, re, shlex, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

CAT = None


def catalog():
    global CAT
    if CAT is None:
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'catalog.json')
        CAT = json.load(open(p, encoding='utf8'))
    return CAT


TIME_WORDS = ('day', 'night', 'evening')
SHOTS = ('wide', 'establishing', 'full', 'medium', 'medium_close', 'close', 'closeup', 'ecu', 'group', 'two_shot')
TRANSITIONS = ('cut', 'whip', 'dissolve', 'fade', 'zoom', 'flash', 'slide')
DIRS = {'left': -1, 'right': 1, 'front': 0, '-1': -1, '1': 1, '0': 0}


def num(s):
    try: return float(s)
    except (TypeError, ValueError): return None


def when(tok):
    """'@every' -> 'w:every', '@every#2' -> 'w:every#2', '@50%' -> '50%', '@1.5' -> 1.5, '@end-1' -> 'end-1'"""
    t = tok.lstrip('@')
    if not t: return 0
    if num(t) is not None: return float(t)
    if t.endswith('%') or re.match(r'^end([+-][\d.]+)?$', t) or t.startswith('w:') or t.startswith('seg:'): return t   # 'end' / 'end-1', but not the word 'ending'
    return 'w:' + t.lower().strip('.,!?;:"\'')


def kv(tok):
    if '=' in tok and not tok.startswith('@'):
        k, v = tok.split('=', 1)
        n = num(v)
        if v.lower() in ('true', 'yes'): return k, True
        if v.lower() in ('false', 'no'): return k, False
        return k, (n if n is not None else v)
    return None, None


def split_parts(line):
    out, cur, q = [], '', False
    for ch in line:
        if ch == '"': q = not q
        if ch == '|' and not q: out.append(cur.strip()); cur = ''
        else: cur += ch
    out.append(cur.strip())
    return [p for p in out if p]


def toks(part):
    try: return shlex.split(part, posix=True)
    except ValueError: return part.split()


def parse_cast(spec):
    cast = {}
    C = catalog()
    for item in split_parts(spec):
        if '=' not in item: continue
        name, rest = item.split('=', 1)
        name = name.strip(); c = {}
        for t in toks(rest):
            k, v = kv(t)
            if k: c[k if k != 'color' else 'col'] = v
            elif t.startswith('#'): c['col' if 'col' not in c else 'pants'] = t
            elif t in C['outfits']: c['outfit'] = t
            elif t in C['hats']: c['hat'] = t
            elif t in C['hair']: c['hair'] = t
            elif t in C['accessories']: c.setdefault('acc', []).append(t)
            elif t == 'glasses': c['glasses'] = True
            elif re.match(r'^[a-z]{2}_[a-z]+$', t): c['voice'] = t
        cast[name] = c
    return cast


def parse_actor(tk, cast):
    C = catalog(); a = {'id': tk[0]}; acts = []
    for t in tk[1:]:
        k, v = kv(t)
        if k:
            if k == 'dir': a['dir'] = DIRS.get(str(v).replace('.0', ''), v)
            elif k in ('hold',): a['hold'] = v
            elif k == 'as': a['as'] = v
            else: a[k] = v
            continue
        m = re.match(r'^([a-z_]+)>([\d.]+)(@.+)?$', t)              # walk>.8  run>.2@word
        if m:
            acts.append({'at': when(m.group(3)) if m.group(3) else 0, 'do': m.group(1), 'to': float(m.group(2))}); continue
        m = re.match(r'^([a-z_]+)(@.+)$', t)                         # shocked@every
        if m and (m.group(1) in C['actions'] or m.group(1) in C['expressions'] or m.group(1) in C['held'] or m.group(1) in DIRS):
            n, at = m.group(1), when(m.group(2))
            if n in DIRS: acts.append({'at': at, 'dir': DIRS[n]})
            elif n in C['actions']: acts.append({'at': at, 'do': n})
            elif n in C['expressions']: acts.append({'at': at, 'expr': n})
            else: acts.append({'at': at, 'hold': n})
            continue
        if num(t) is not None: a['x'] = float(t)
        elif t in DIRS and t not in ('1', '-1', '0'): a['dir'] = DIRS[t]
        elif t in C['actions'] and 'do' not in a: a['do'] = t
        elif t in C['expressions']: a['expr'] = t
        elif t in C['outfits']: a['outfit'] = t
        elif t in C['hats']: a['hat'] = t
        elif t in C['held']: a['hold'] = t
        elif t.startswith('#'): a['col'] = t
        elif t == 'flip': a['dir'] = -1
        else: raise ValueError(f'actor "{tk[0]}": do not know "{t}"')
    if acts: a['actions'] = acts
    return a


def parse_prop(tk):
    p = {'type': tk[0]}
    for t in tk[1:]:
        k, v = kv(t)
        if k:
            if k == 'count':                                         # count=1>200 (grows while shown)
                a, b = str(v).split('>'); p['count'] = {'from': float(a), 'to': float(b), 'at': 0, 'dur': 2.5}
            else: p[k] = v
        elif t.startswith('@'): p['at'] = when(t)
        elif num(t) is not None: p['x'] = float(t)
        elif t in ('pop', 'drop', 'grow', 'fade', 'spin', 'float', 'slide'): p['anim'] = t
        elif t == 'flip': p['flip'] = True
        else: p['text'] = t
    return p


def parse_overlay(tk):
    ty = tk[0]; o = {'type': ty}; strs, nums_ = [], []
    for t in tk[1:]:
        k, v = kv(t)
        if k: o[k] = v; continue
        if t.startswith('@'): o['at'] = when(t); continue
        m = re.match(r'^(-?[\d.,]+)>(-?[\d.,]+)$', t)
        if m: o['from'], o['to'] = float(m.group(1).replace(',', '')), float(m.group(2).replace(',', '')); continue
        if re.match(r'^-?[\d.,]+(,[\d.]+)+$', t) and ty == 'chart': o['values'] = [float(x) for x in t.split(',')]; continue
        strs.append(t)
    if ty == 'counter':
        if strs: o['label'] = strs[0]
        if 'to' not in o and len(strs) > 1 and num(strs[1].replace(',', '')) is not None: o['from'], o['to'] = 0, float(strs[1].replace(',', ''))
    elif ty in ('big', 'flash_text'):
        if strs: o['text'] = strs[0]
        if len(strs) > 1: o['sub'] = strs[1]
    elif ty in ('title', 'chapter'):
        if strs: o['text'] = strs[0]
        if len(strs) > 1: o['kicker'] = strs[1]
    elif ty in ('date',): o['text'] = ' '.join(strs)
    elif ty == 'timer':
        for s in strs:
            if s in ('s', 'm', 'h', 'd', 'y', 'clock'): o['unit'] = s
            else: o['label'] = s
    elif ty == 'bar':
        if strs: o['label'] = strs[0]
    elif ty == 'label':
        if strs: o['text'] = strs[0]
        if len(strs) > 1: o['target'] = strs[1]
    elif ty == 'icon':
        if strs: o['icon'] = strs[0]
        if len(strs) > 1: o['target'] = strs[1]
    elif ty == 'list': o['items'] = strs
    elif ty == 'compare':
        if len(strs) >= 4: o['left'] = {'label': strs[0], 'value': strs[1]}; o['right'] = {'label': strs[2], 'value': strs[3]}
    elif ty == 'chart':
        if strs: o['label'] = strs[0]
    elif ty == 'choice':   # choice "Stay" "1:02" "Walk" "5:40"
        for key, v in zip(('a', 'ta', 'b', 'tb'), strs): o[key] = v
    elif ty == 'ending':   # ending "Rescued on day 4" kind=good n=3 of=7 back=2:14
        if strs: o['text'] = strs[0]
        for key in ('n', 'of'):
            if isinstance(o.get(key), float): o[key] = int(o[key])
    elif ty == 'quote':
        if strs: o['text'] = strs[0]
        if len(strs) > 1: o['by'] = strs[1]
    elif ty == 'notify':   # notify "+$100" "Lily hates you" app=BANK n=2
        if strs: o['text'] = strs[0]
        if len(strs) > 1: o['sub'] = strs[1]
        if isinstance(o.get('n'), float): o['n'] = int(o['n'])
    return o


DEVICES = ('phone', 'tablet', 'laptop', 'tv', 'card', 'half')


def parse_inset(tk, cast):
    """inset phone place=kitchen who=mom:talk:happy "Mom"      a live video call (who = name:action:expression, + for more)
       inset tv place=city who=host:talk "BREAKING NEWS"        the news on a TV
       inset half left place=kitchen who=mom:phone "MOM"        one half of a split screen (place two of them on a void shot)
       inset chat "Mom" "them: Where are you??" "me: Busy"     a chat that fills up message by message
       inset browser "how does the internet work" error="No results"   a search page that types itself
       inset phone "NO SERVICE / 0 bars" icon=warning          a screen with big text (/ = new line)"""
    C = catalog(); o = {'type': 'inset'}; strs = []
    for t in tk[1:]:
        k, v = kv(t)
        if k: o[k] = v; continue
        if t.startswith('@'): o['at'] = when(t); continue
        if t in DEVICES: o['device'] = t
        elif t == 'chat': o['device'] = 'phone'; o['items'] = []
        elif t == 'browser': o['device'] = o.get('device', 'laptop'); o['search'] = ''
        elif t in ('left', 'right', 'center'): o['pos'] = t
        else: strs.append(t)
    if 'items' in o:
        if strs: o['text'] = strs[0]; o['items'] = strs[1:]
    elif 'search' in o:
        if strs and not o['search']: o['search'] = strs[0]
    elif strs: o['text'] = strs[0] if 'place' in o else ' / '.join(strs)
    place = o.pop('place', None)
    if place:
        sc = {'location': place}
        for k in ('time', 'lighting', 'extras'):
            if k in o: sc[k] = o.pop(k)
        if sc.get('time') and sc['time'] not in TIME_WORDS: sc['lighting'] = sc.pop('time')
        actors = []
        for w in str(o.pop('who', '') or '').split('+'):
            if not w: continue
            bits = w.split(':'); a = {'id': bits[0]}
            for b in bits[1:]:
                if b in C['actions']: a['do'] = b
                elif b in C['expressions']: a['expr'] = b
                elif b in C['held']: a['hold'] = b
                elif num(b) is not None: a['x'] = float(b)
            actors.append(a)
        n = len(actors)
        for i, a in enumerate(actors):
            a.setdefault('x', .5 if n == 1 else .35 + i * .3 if n == 2 else round((i + 1) / (n + 1), 3))
        if n == 2: actors[0].setdefault('dir', 1); actors[1].setdefault('dir', -1)
        sc['actors'] = actors
        ids = [a['id'] for a in actors]
        sc['camera'] = {'shot': o.pop('shot', 'medium' if n == 1 else 'two_shot' if n == 2 else 'wide'), 'move': 'still', **({'focus': ids if n > 1 else ids[0]} if ids else {})}
        o['scene'] = sc
    o.setdefault('device', 'phone')
    return o


def parse_fx(tk, cast_ids):
    f = {'type': tk[0]}
    for t in tk[1:]:
        k, v = kv(t)
        if k: f[k] = v
        elif t.startswith('@'): f['at'] = when(t)
        else: f['target'] = t
    return f


def parse_camera(tk, cast_ids, moves):
    c = {}; keys = []
    for t in tk:
        k, v = kv(t)
        if k == 'on': c['focus'] = v.split('+') if '+' in str(v) else v
        elif k: c[k] = v
        elif t in SHOTS: c['shot'] = t
        elif t in moves: c['move'] = t
        elif t.split('+')[0] in cast_ids: c['focus'] = t.split('+') if '+' in t else t
        elif t.startswith('@'): c['at'] = when(t)
        elif t == 'cut': c['cut'] = True
    return c


def num_or(v, d):
    try: return float(v)
    except (TypeError, ValueError): return d


def default_layout(sc, i, cast):
    actors = sc.get('actors', [])
    side_ov = any(o['type'] in ('big', 'list', 'compare', 'chart', 'quote', 'inset') and o.get('pos') not in ('top', 'left', 'center') and o.get('device') != 'half' for o in sc.get('overlays', []))
    free = [a for a in actors if 'x' not in a and a.get('y') is None]
    n = len(actors)
    slots = {1: [.3 if side_ov else .5], 2: [.33, .67], 3: [.2, .5, .8], 4: [.16, .39, .61, .84]}.get(n, [(k + 1) / (n + 1) for k in range(n)])
    fixed = [a['x'] for a in actors if 'x' in a]
    for a in free:  # free actors take the open slot farthest from actors placed by hand
        cand = sorted(slots, key=lambda x: -min([abs(x - f) for f in fixed] or [1]))
        a['x'] = cand[0]; fixed.append(cand[0]); slots = [x for x in slots if x != cand[0]] or slots
    if n == 2 and all('dir' not in a for a in actors):
        l, r = sorted(actors, key=lambda a: a['x']); l['dir'] = 1; r['dir'] = -1
    used = [a['x'] for a in actors]
    for p in sc.get('props', []):
        if 'x' not in p and p.get('y') is None:
            p['x'] = .78 if not used or min(used) < .5 else .22
    for a in actors:  # typing at nothing looks wrong: give a sitting typist a desk and a laptop
        if a.get('do') in ('sit_type', 'type') and not any(p.get('type') in ('desk', 'table', 'laptop', 'computer') and abs(num_or(p.get('x'), .5) - a['x']) < .2 for p in sc.get('props', [])):
            sc.setdefault('props', []).extend([{'type': 'desk', 'x': a['x']}, {'type': 'laptop', 'x': a['x']}])
            if a.get('do') == 'type': a['do'] = 'sit_type'
    sitters = [a['x'] for a in actors if str(a.get('do', '')).startswith('sit')]
    desks = [p for p in sc.get('props', []) if p.get('type') in ('desk', 'table') and any(abs(p.get('x', 0) - x) < .12 for x in sitters)]
    for d in desks:  # a desk in front of the person sitting at it hides their legs
        d.setdefault('front', True)
        for p in sc.get('props', []):
            if p is not d and p.get('type') not in ('desk', 'table', 'chair') and abs(p.get('x', 0) - d.get('x', 0)) < .15: p.setdefault('front', True); p['z'] = min(num_or(p.get('z'), 0), num_or(d.get('z'), 0)) - .02
            if any(abs(p.get('x', 0) - x) < .06 for x in sitters): p['x'] = round(p.get('x', 0) + .085, 3)  # beside the face, not over it
    if 'camera' not in sc:
        ids = [a.get('as') or a['id'] for a in actors]
        lying = any(a.get('do') in ('lie', 'sleep', 'lie_sick') for a in actors)
        if not ids: sc['camera'] = {'shot': 'wide', 'move': ['push', 'drift', 'pan_right', 'pull'][i % 4]}
        elif len(ids) == 1:
            opts = [{'shot': 'medium', 'move': 'push'}, {'shot': 'wide', 'move': 'push'}, {'shot': 'medium', 'move': 'pan_right'}, {'shot': 'close', 'move': 'push'}, {'shot': 'medium', 'move': 'pull'}, {'shot': 'wide', 'move': 'pan_left'}]
            c = dict(opts[i % len(opts)]); c['focus'] = ids[0]
            if side_ov or lying or sc.get('props'): c['shot'] = 'wide' if lying else c['shot'] if c['shot'] != 'close' else 'medium'
            sc['camera'] = c
        elif len(ids) == 2: sc['camera'] = {'shot': 'two_shot' if i % 3 else 'wide', 'focus': ids, 'move': ['push', 'drift', 'pull'][i % 3]}
        else: sc['camera'] = {'shot': 'wide', 'move': ['push', 'drift'][i % 2]}


def run(script_path, project_dir):
    C = catalog()
    lines = open(script_path, encoding='utf8').read().splitlines()
    story = {'title': '', 'voice': {}, 'music': {'mood': 'curious'}, 'cast': {}, 'scenes': []}
    cur, chapter, chapter_n, errors, cur_chapter = None, None, 0, [], None
    moves = set(C['moves'])
    for ln, raw in enumerate(lines, 1):
        line = raw.strip()
        if not line or (line.startswith('#') and not line.startswith('##')): continue
        if line.startswith('##'):
            chapter = line.lstrip('#').strip(); chapter_n += 1
            chapter, _, kick = chapter.partition('|'); chapter, kick = chapter.strip(), kick.strip()   # "## Title | PATH A" sets the tag
            continue
        m = re.match(r'^(title|minutes|voice|speed|music|cast|dialogue_voice|captions|blur|watermark|theme):\s*(.*)$', line, re.I)
        if m and cur is None:
            k, v = m.group(1).lower(), m.group(2).strip()
            if k == 'title': story['title'] = v
            elif k == 'minutes': story['target_minutes'] = float(v)
            elif k == 'voice': story['voice']['narrator'] = v
            elif k == 'speed': story['voice']['speed'] = float(v)
            elif k == 'dialogue_voice': story['voice']['dialogue'] = v
            elif k == 'music': story['music'] = {'mood': 'none' if v.lower() in ('off', 'no', 'none') else v} if not v.endswith(('.mp3', '.wav', '.ogg')) else {'file': v}
            elif k == 'cast': story['cast'].update(parse_cast(v))
            elif k == 'captions': story.setdefault('config', {})['captions'] = v.lower() not in ('off', 'no', 'false')
            elif k == 'blur': story.setdefault('config', {})['bgBlur'] = float(v)
            elif k == 'watermark': story.setdefault('config', {})['watermark'] = v
            elif k == 'theme': story.setdefault('config', {})['theme'] = v.lower()
            continue
        if line.startswith('@'):
            parts = split_parts(line[1:])
            loc_t = toks(parts[0]); sc = {'location': loc_t[0], 'lines': [], 'src': ln}
            for t in loc_t[1:]:
                k, v = kv(t)
                if k in ('wall', 'col', 'text', 'board', 'planet', 'px', 'py', 'pr', 'screen', 'open', 'alarm', 'list', 'ship', 'code', 'police', 'stairs', 'view'): sc.setdefault('env', {})[k] = v
                elif k: sc[k] = v
                elif t in TIME_WORDS: sc['time'] = t
                elif t in C['lighting']: sc['lighting'] = t
                else: sc.setdefault('env', {})['text'] = t
            cast_ids = set(story['cast'])
            for p in parts[1:]:
                tk = toks(p)
                if not tk: continue
                h = tk[0]
                try:
                    if h in cast_ids or h == 'you': sc.setdefault('actors', []).append(parse_actor(tk, story['cast']))
                    elif h == 'sfx': sc.setdefault('sfx', []).append({'name': tk[1], 'at': next((when(t) for t in tk[2:] if t.startswith('@')), 0)})
                    elif h == 'inset': sc.setdefault('overlays', []).append(parse_inset(tk, story['cast']))
                    elif h in C['overlays']: sc.setdefault('overlays', []).append(parse_overlay(tk))
                    elif h in C['fx']: sc.setdefault('fx', []).append(parse_fx(tk, cast_ids))
                    elif h in C['props']: sc.setdefault('props', []).append(parse_prop(tk))
                    elif h in TRANSITIONS and len(tk) == 1: sc['transition'] = h
                    elif h in SHOTS or h in moves or h.startswith('@') and len(tk) > 1:
                        c = parse_camera(tk, cast_ids, moves)
                        if 'at' in c: sc.setdefault('camera', {}).setdefault('keys', []).append(c)
                        elif 'camera' in sc and 'keys' in sc['camera']: sc['camera']['keys'].insert(0, c)
                        else: sc['camera'] = c
                    elif h == 'cam':
                        sc.setdefault('camera', {}).setdefault('keys', []).append(parse_camera(tk[1:], cast_ids, moves))
                    else: errors.append(f'line {ln}: do not know "{h}" (not a cast name, prop, overlay, fx, camera or transition)')
                except ValueError as e:
                    errors.append(f'line {ln}: {e}')
            if 'camera' in sc and 'keys' in sc['camera'] and len(sc['camera']) > 1:
                base = {k: v for k, v in sc['camera'].items() if k != 'keys'}; sc['camera'] = {'keys': [base] + sc['camera']['keys']}
            if chapter:
                sc.setdefault('overlays', []).insert(0, {'type': 'title', 'text': chapter, 'kicker': kick or f'Chapter {chapter_n}', 'at': 0, 'until': 2.6})
                sc.setdefault('transition', 'fade'); cur_chapter = dict({'n': chapter_n, 'title': chapter}, **({'kick': kick.upper()} if kick else {})); chapter = None
            if cur_chapter: sc['chapter'] = cur_chapter
            story['scenes'].append(sc); cur = sc
            continue
        if cur is None:
            errors.append(f'line {ln}: text before the first @ shot line'); continue
        m = re.match(r'^([a-z_][a-z0-9_]*):\s*"?(.+?)"?$', line)
        if m and m.group(1) in story['cast']:
            cur['lines'].append({'speaker': m.group(1), 'text': m.group(2)})
        else:
            cur['lines'].append(line)
    for i, sc in enumerate(story['scenes']):
        sc['id'] = f's{i + 1:03d}'
        default_layout(sc, i, story['cast'])
        if not sc['lines']: sc.pop('lines'); sc.setdefault('dur', 2.5)
    if story['scenes'] and 'transition' not in story['scenes'][0]: story['scenes'][0]['transition'] = 'cut'
    os.makedirs(project_dir, exist_ok=True)
    out = os.path.join(project_dir, 'story.json')
    if os.path.exists(out):  # keep what `wis fit` tuned (voice speed, holds) unless the script sets them itself
        try:
            old = json.load(open(out, encoding='utf8'))
            if 'speed' not in story['voice'] and (old.get('voice') or {}).get('speed'): story['voice']['speed'] = old['voice']['speed']
            if (old.get('timing') or {}).get('hold') is not None: story.setdefault('timing', {}).setdefault('hold', old['timing']['hold'])
        except Exception: pass
    json.dump(story, open(out, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    words = sum(len((l if isinstance(l, str) else l['text']).split()) for sc in story['scenes'] for l in sc.get('lines', []))
    est = words / 2.7 + len(story['scenes']) * .45
    print(f"{len(story['scenes'])} shots, {words} spoken words, about {est / 60:.1f} min"
          + (f" (target {story['target_minutes']:g} min = about {int(story['target_minutes'] * 60 * 2.7 * .93)} words)" if story.get('target_minutes') else '') + f' -> {out}')
    intro = [sc for sc in story['scenes'] if 'chapter' not in sc]
    if len(intro) < len(story['scenes']):   # the hook: everything before the first ## chapter
        iw = sum(len((l if isinstance(l, str) else l['text']).split()) for sc in intro for l in sc.get('lines', []))
        isec = iw / 2.7 + len(intro) * .45
        if isec > 35: print(f'  ! hook runs about {isec:.0f} s before chapter 1: keep it under 35 s (gain + catch + open question), cut about {(isec - 30) * 2.7:.0f} words')
        # after the hook the story must go on from the hook's moment, not jump back to a calm "before"
        import re as _re
        ch1 = story['scenes'][len(intro):len(intro) + 2]
        txt = ' '.join((l if isinstance(l, str) else l['text']) for sc in ch1 for l in sc.get('lines', []))
        back = _re.search(r"\b(\w+ (?:minutes|hours|days|weeks|months|years) (?:earlier|before|ago)|earlier that|let'?s go back|rewind|it all (?:started|began)|everything (?:is|was) (?:perfect|normal|fine)|a normal (?:day|morning|night))\b", txt, _re.I)
        def _mins(t):
            m = _re.match(r'\s*(\d{1,2}):(\d\d)\s*([AP]M)?', t or '', _re.I)
            if not m: return None
            h = int(m.group(1)) % 12 + (12 if (m.group(3) or '').upper() == 'PM' else 0)
            return h * 60 + int(m.group(2))
        hook_txt = ' '.join((l if isinstance(l, str) else l['text']) for sc in intro for l in sc.get('lines', []))
        hook_t = [_mins(m) for m in _re.findall(r'\d{1,2}:\d\d\s*[AP]M', hook_txt, _re.I)]
        ch_t = _mins((story['scenes'][len(intro)].get('chapter') or {}).get('kick'))
        if back or (hook_t and ch_t is not None and ch_t < min(hook_t)):
            why = f'"{back.group(0)}"' if back else 'chapter 1 is set before the hook\'s time'
            print(f'  ! chapter 1 jumps back in time after the hook ({why}): keep going from the hook\'s moment and drop the calm "before" scene (viewers leave in the dip)')
    for e in errors: print('  !! ' + e)
    return story, errors


if __name__ == '__main__':
    s, errs = run(sys.argv[1], sys.argv[2])
    sys.exit(1 if errs else 0)
