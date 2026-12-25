"""SEO/GEO для всіх мов: title, description, keywords, canonical, hreflang, Open Graph, JSON-LD.
Викликається з build.py для української сторінки й для кожної перекладеної копії."""
import json, re, html as H

SITE = 'https://uasmartquiz.com'
PRE = {'uk': '', 'en': '/en', 'he': '/he'}
LOCALE = {'uk': 'uk_UA', 'en': 'en_US', 'he': 'he_IL'}

KW = {
 'uk': 'квіз Ізраїль, квіз Тель-Авів, квіз Нетанія, квіз Хайфа, український квіз, квіз українською, паб-квіз, пабквіз, інтелектуальна гра, вікторина, командна гра, квіз для компанії, корпоратив Ізраїль, корпоратив Тель-Авів, тімбілдинг Ізраїль, квіз на день народження, тематичний квіз, новорічний квіз, квіз Хелловін, онлайн квіз, квіз у Zoom, українці в Ізраїлі, українська громада Ізраїль, дозвілля Тель-Авів, куди піти в Тель-Авіві, розваги для дорослих, вечірка з квізом, UA Smart Quiz',
 'en': 'pub quiz Tel Aviv, quiz night Israel, trivia night Tel Aviv, quiz night Tel Aviv, trivia Israel, pub quiz Israel, team building Israel, team building Tel Aviv, corporate quiz, corporate event Israel, company party ideas Israel, birthday quiz party, themed quiz, New Year quiz, Halloween quiz, online quiz, Zoom quiz, virtual team building, Ukrainian quiz, Ukrainians in Israel, things to do in Tel Aviv at night, Netanya events, Haifa events, quiz host Israel, UA Smart Quiz',
 'he': 'חידון, ערב חידון, חידון פאב, חידון פאב תל אביב, ערב טריוויה, טריוויה, טריוויה תל אביב, חידון בתל אביב, חידון בנתניה, חידון בחיפה, פעילות גיבוש, גיבוש לחברות, גיבוש עובדים, אירוע חברה, ערב חברה, חידון לאירוע חברה, חידון ליום הולדת, מסיבת יום הולדת למבוגרים, חידון בנושא, חידון שנה חדשה, חידון אונליין, חידון בזום, גיבוש וירטואלי, מנחה חידונים, הפקת חידון, מה לעשות בתל אביב בערב, בילוי בתל אביב, חידון באוקראינית, UA Smart Quiz',
}
# key pages: (title, description) per language
PAGE = {
 'index.html': {
  'uk': ('UA Smart Quiz — квізи українською в Ізраїлі: Тель-Авів, Нетанія, Хайфа',
         'Український паб-квіз в Ізраїлі: тематичні квізи, корпоративи й тімбілдинги, квізи на день народження та онлайн-ігри. Найближча гра — Новорічний квіз 29.12 у Тель-Авіві. Реєстрація команд і гравців без команди.'),
  'en': ('UA Smart Quiz — Pub Quiz & Trivia Nights in Tel Aviv, Israel',
         'Pub quiz and trivia nights in Israel: themed quizzes, corporate team building, birthday quiz parties and online quizzes. Next game — New Year Quiz on 29.12 in Tel Aviv. Register a team or come alone.'),
  'he': ('UA Smart Quiz — ערבי חידון וטריוויה בתל אביב ובכל הארץ',
         'ערבי חידון פאב וטריוויה בישראל: חידונים בנושאים, פעילות גיבוש לחברות, חידון ליום הולדת וחידונים אונליין. המשחק הבא – חידון השנה החדשה ב־29.12 בתל אביב. רשמו קבוצה או בואו לבד.')},
 'services/index.html': {
  'uk': ('Послуги — квіз на корпоратив, день народження, тематичні та онлайн-квізи | UA Smart Quiz',
         'Відкриті квізи в Тель-Авіві, тематичні квізи, корпоративи й тімбілдинги, квізи на приватні свята та онлайн-ігри в Zoom. Проводимо по всьому Ізраїлю.'),
  'en': ('Services — Corporate Quiz, Team Building, Birthday & Online Quizzes | UA Smart Quiz',
         'Open quiz nights in Tel Aviv, themed quizzes, corporate team building, private party quizzes and online Zoom quizzes anywhere in Israel.'),
  'he': ('שירותים – חידון לאירוע חברה, גיבוש, יום הולדת וחידון אונליין | UA Smart Quiz',
         'ערבי חידון פתוחים בתל אביב, חידונים בנושאים, פעילויות גיבוש לחברות, חידונים למסיבות פרטיות וחידונים אונליין בזום בכל הארץ.')},
 'round.html': {
  'uk': ('Спробуй квіз онлайн — приклади питань | UA Smart Quiz',
         'Безкоштовний міні-квіз онлайн: питання з різних раундів нашої гри — займенники, «знайдіть зайве», «хто я?», «правда чи брехня». Перевір себе перед справжнім квізом.'),
  'en': ('Try a Free Online Quiz — Sample Trivia Questions | UA Smart Quiz',
         'Free online mini quiz with real trivia questions from our pub quiz rounds: odd one out, who am I, true or false and more.'),
  'he': ('נסו חידון אונליין בחינם – שאלות טריוויה לדוגמה | UA Smart Quiz',
         'מיני־חידון אונליין בחינם עם שאלות טריוויה אמיתיות מהסבבים שלנו: מצאו את היוצא דופן, מי אני, אמת או שקר ועוד.')},
 'register/index.html': {
  'uk': ('Реєстрація на Новорічний квіз 29.12 у Тель-Авіві | UA Smart Quiz',
         'Зареєструй команду (6–10 гравців) або приходь сам — знайдемо тобі команду. Новорічний квіз 29.12 о 19:00, ресторан «Sho?», Карлебах 3, Тель-Авів.'),
  'en': ('Register for the New Year Quiz on 29.12 in Tel Aviv | UA Smart Quiz',
         'Register a team (6–10 players) or come alone — we will find you a team. New Year Quiz, 29.12 at 19:00, “Sho?” restaurant, Karlebach 3, Tel Aviv.'),
  'he': ('הרשמה לחידון השנה החדשה ב־29.12 בתל אביב | UA Smart Quiz',
         'רשמו קבוצה (6–10 שחקנים) או בואו לבד – נמצא לכם קבוצה. חידון השנה החדשה, 29.12 בשעה 19:00, מסעדת “Sho?”, קרליבך 3, תל אביב.')},
 'game/index.html': {
  'uk': ('Безкоштовні онлайн-ігри з качками — UA Smart Quiz',
         'Безкоштовні браузерні ігри без реєстрації даних: судоку з качками, вгадай слово, мемо, раннери та аркади. Один нік, рейтинг топ-10.'),
  'en': ('Free Online Games with Ducks — UA Smart Quiz',
         'Free browser games: duck sudoku, word guessing, memory cards, runners and arcade games. One nickname, top-10 leaderboards.'),
  'he': ('משחקים אונליין בחינם עם ברווזים – UA Smart Quiz',
         'משחקי דפדפן בחינם: סודוקו ברווזים, ניחוש מילים, משחק זיכרון, משחקי ריצה וארקייד. כינוי אחד, טבלת טופ 10.')},
}
EVENT = {
 'uk': ('Новорічний квіз UA Smart Quiz', 'Магія, ілюзії та святковий вайб: новорічний паб-квіз українською.'),
 'en': ('UA Smart Quiz New Year Quiz', 'Magic, illusions and holiday vibes: a New Year pub quiz (in Ukrainian).'),
 'he': ('חידון השנה החדשה של UA Smart Quiz', 'קסמים, אשליות ואווירת חג: חידון פאב לשנה החדשה (באוקראינית).'),
}
ORG_DESC = {
 'uk': 'UA Smart Quiz — команда з Ізраїлю, що проводить інтелектуальні квізи: відкриті паб-квізи українською в Тель-Авіві, тематичні квізи, корпоративи й тімбілдинги, квізи на приватні свята та онлайн-ігри.',
 'en': 'UA Smart Quiz is an Israel-based team running pub quizzes and trivia nights: open quizzes in Tel Aviv (in Ukrainian), themed quizzes, corporate team building, private party quizzes and online games, in Ukrainian, English and Hebrew.',
 'he': 'UA Smart Quiz הוא צוות מישראל שמפיק ערבי חידון וטריוויה: חידוני פאב פתוחים בתל אביב (באוקראינית), חידונים בנושאים, פעילויות גיבוש לחברות, חידונים למסיבות פרטיות ומשחקים אונליין – באוקראינית, באנגלית ובעברית.',
}

def url_of(f):
    d = f[:-len('index.html')] if f.endswith('index.html') else f
    return '/' + d

def _faq(page_html):
    out = []
    for m in re.finditer(r'<details[^>]*>\s*<summary>(.*?)</summary>\s*<div class="ans">(.*?)</div>', page_html, re.S):
        q = re.sub(r'<[^>]+>', '', m.group(1)).strip(); a = re.sub(r'<[^>]+>', '', m.group(2)).strip()
        q = re.sub(r'\s+', ' ', H.unescape(q)); a = re.sub(r'\s+', ' ', H.unescape(a))
        if q and a: out.append({'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}})
    return out

def ld(f, lang, page_html):
    u = SITE + PRE[lang] + url_of(f)
    org = {'@type': ['Organization', 'EntertainmentBusiness'], '@id': SITE + '/#org', 'name': 'UA Smart Quiz',
           'url': SITE + PRE[lang] + '/', 'logo': SITE + '/photos/logo-yellow.png', 'image': SITE + '/photos/ny-7.jpg',
           'description': ORG_DESC[lang], 'email': 'uasmartquiz@gmail.com',
           'sameAs': ['https://www.instagram.com/uasmartquiz', 'https://t.me/uasmartquiz'],
           'areaServed': [{'@type': 'Country', 'name': 'Israel'}, {'@type': 'City', 'name': 'Tel Aviv'}, {'@type': 'City', 'name': 'Netanya'}, {'@type': 'City', 'name': 'Haifa'}],
           'address': {'@type': 'PostalAddress', 'addressLocality': 'Tel Aviv', 'addressCountry': 'IL'},
           'knowsLanguage': ['uk', 'en', 'he'], 'priceRange': '₪₪'}
    graph = [org, {'@type': 'WebPage', '@id': u, 'url': u, 'inLanguage': lang, 'isPartOf': {'@type': 'WebSite', '@id': SITE + '/#site', 'name': 'UA Smart Quiz', 'url': SITE + '/'}}]
    if f in ('index.html', 'register/index.html'):
        n, d = EVENT[lang]
        graph.append({'@type': 'Event', 'name': n, 'description': d, 'startDate': '2026-12-29T19:00:00+02:00', 'endDate': '2026-12-29T22:30:00+02:00',
                      'eventStatus': 'https://schema.org/EventScheduled', 'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
                      'inLanguage': 'uk', 'image': SITE + '/photos/ny-7.jpg',
                      'location': {'@type': 'Place', 'name': 'Sho?', 'address': {'@type': 'PostalAddress', 'streetAddress': 'Karlebach 3', 'addressLocality': 'Tel Aviv', 'addressCountry': 'IL'}},
                      'offers': {'@type': 'Offer', 'price': '80', 'priceCurrency': 'ILS', 'availability': 'https://schema.org/InStock', 'url': SITE + PRE[lang] + '/register/'},
                      'organizer': {'@id': SITE + '/#org'}, 'performer': {'@id': SITE + '/#org'}})
    if f == 'index.html':
        faq = _faq(page_html)
        if faq: graph.append({'@type': 'FAQPage', 'mainEntity': faq})
    return '<script type="application/ld+json" id="ld-seo">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>'

def strip(s):
    s = re.sub(r'\s*<!--seo-->.*?<!--/seo-->', '', s, flags=re.S)
    return s

def apply(s, f, lang):
    s = strip(s)
    u = SITE + PRE[lang] + url_of(f)
    if f in PAGE:
        t, d = PAGE[f][lang]
        s = re.sub(r'<title>.*?</title>', '<title>' + H.escape(t, quote=False) + '</title>', s, count=1, flags=re.S)
        s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + H.escape(d) + '">', s, count=1)
        s = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="' + H.escape(t) + '">', s, count=1)
        s = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="' + H.escape(d) + '">', s, count=1)
    # remove tags we manage
    s = re.sub(r'\s*<link rel="canonical"[^>]*>', '', s)
    s = re.sub(r'\s*<meta property="og:url"[^>]*>', '', s)
    s = re.sub(r'\s*<meta name="keywords"[^>]*>', '', s)
    s = re.sub(r'\s*<meta property="og:locale[^>]*>', '', s)
    alt = ''.join(f'<meta property="og:locale:alternate" content="{LOCALE[l]}">' for l in LOCALE if l != lang)
    tm = re.search(r'<title>.*?</title>', s, re.S)
    title = re.sub(r'<[^>]+>', '', tm.group(0)) if tm else 'UA Smart Quiz'
    block = ('\n<!--seo--><link rel="canonical" href="' + u + '"><meta property="og:url" content="' + u + '">'
             '<meta property="og:type" content="website"><meta property="og:site_name" content="UA Smart Quiz">'
             '<meta property="og:locale" content="' + LOCALE[lang] + '">' + alt +
             '<meta name="keywords" content="' + H.escape(KW[lang]) + '">'
             '<link rel="alternate" hreflang="x-default" href="' + SITE + url_of(f) + '">'
             '<meta name="robots" content="index,follow,max-image-preview:large">' +
             ld(f, lang, s) + '<!--/seo-->')
    if 'property="og:image"' not in s:
        block = block.replace('<!--/seo-->', '<meta property="og:image" content="' + SITE + '/photos/ny-7.jpg"><!--/seo-->')
    s = s.replace('</head>', block + '\n</head>', 1)
    return s

def sitemap(pages, root):
    import datetime
    today = datetime.date.today().isoformat()
    pr = {'index.html': '1.0', 'register/index.html': '0.9', 'services/index.html': '0.9', 'round.html': '0.7', 'game/index.html': '0.6', 'sponsors.html': '0.5'}
    rows = []
    for f in pages:
        for lang in ('uk', 'en', 'he'):
            u = SITE + PRE[lang] + url_of(f)
            alts = ''.join(f'<xhtml:link rel="alternate" hreflang="{l}" href="{SITE + PRE[l] + url_of(f)}"/>' for l in ('uk', 'en', 'he'))
            alts += f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE + url_of(f)}"/>'
            p = pr.get(f, '0.6' if f.startswith('services/') else '0.4')
            rows.append(f'<url><loc>{u}</loc><lastmod>{today}</lastmod><priority>{p}</priority>{alts}</url>')
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + '\n'.join(rows) + '\n</urlset>\n'
    open(root + 'sitemap.xml', 'w').write(xml)
    open(root + 'robots.txt', 'w').write('User-agent: *\nAllow: /\nDisallow: /tools/\n\nSitemap: ' + SITE + '/sitemap.xml\n')
