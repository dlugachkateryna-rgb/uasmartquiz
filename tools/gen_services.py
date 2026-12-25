import os,re,html
import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
rt=open(f'{ROOT}/round.html').read()
base_css=rt[rt.index('<style>')+7:rt.index('/* round types */')]
SV=[
 dict(slug='open-quizzes',name='Відкриті квізи',tag='для всіх',img='crowd-lights.jpg',gal=['big-group.jpg','team-thinking.jpg','happy-winners.jpg'],
  short='Регулярні ігри, куди може прийти будь-хто — командою чи сам.',
  lead='Наші регулярні квізи в Тель-Авіві: приходь зі своєю командою або сам — ми знайдемо тобі команду. Вечір питань, музики, сміху й нових знайомств українською.',
  who='Для всіх, хто любить думати, сміятися й знайомитися: друзів, пар, колег і тих, хто тільки переїхав і шукає своїх.',
  inc=['7 раундів по 7 питань: логіка, факти, наскрізні теми й музичний фінал','ведучий, музика й атмосфера свята','можна прийти без команди — підберемо','призи для команд-переможців'],
  steps=[('Реєструєшся','Заповнюєш коротку форму на сайті — командою або сам.'),('Приходиш','Займаєте стіл, придумуєте назву команди — гра починається.'),('Граєте','Раунди змінюються, ведучий розбирає відповіді після кожного.'),('Нагородження','Переможці отримують призи, а всі — гарний вечір.')],
  cta=('Зареєструватися на гру','../../register/')),
 dict(slug='themed-quizzes',name='Тематичні квізи',tag='теми!',img='costumes.jpg',gal=['ny-2.jpg','photozone.jpg','santa-group.jpg'],
  short='Хелловін, 90-ті, кіно, Новий рік — гра в стилі однієї теми.',
  lead='Хелловін, 90-ті, кіно, Великий Гетсбі, піжамна вечірка чи Новий рік — щоразу нова тема. Питання, музика й завдання зроблені під неї, тож вечір має свій вайб від першого до останнього раунду.',
  who='Для компаній, які хочуть не просто гру, а маленьку вечірку з настроєм, костюмами й тематичною музикою.',
  inc=['7 раундів у стилі теми','музичні та відео-челенджі','костюми й дрес-код — за бажанням','призи для переможців'],
  steps=[('Обираємо тему','Беремо одну з наших тем або придумуємо нову разом із вами.'),('Готуємо гру','Збираємо питання, музику й завдання під тему.'),('Проводимо','Ведучий веде гру, а гості змагаються командами.'),('Нагороджуємо','Переможці отримують призи, а всі — фото й спогади.')],
  cta=('Замовити тематичний квіз','../../index.html#contact')),
 dict(slug='corporate',name='Корпоративи',tag='тімбілдинг',img='winners.jpg',gal=['team-table.jpg','hands-up.jpg','cheers.jpg'],
  short='Тімбілдинг із гумором: колеги змагаються й зближуються.',
  lead='Тімбілдинг із гумором і викликом: колеги змішуються в команди, змагаються й краще пізнають одне одного. Команда, що грає разом, — працює разом.',
  who='Для компаній і команд, які хочуть корпоратив, де розважаються всі, а не лише найактивніші.',
  inc=['питання про вашу компанію чи галузь — за бажанням','ведучий і повний супровід гри','в офісі, ресторані або онлайн','для невеликих і великих команд'],
  steps=[('Заявка','Розповідаєте про команду, дату й побажання.'),('Підлаштовуємо','Обговорюємо формат, тривалість і раунди про вашу компанію.'),('Гра','Ведучий проводить квіз, колеги змагаються командами.'),('Фінал','Нагородження переможців і гарний настрій для всієї команди.')],
  cta=('Замовити корпоратив','../../index.html#contact')),
 dict(slug='private-parties',name='Приватні свята',tag='свято!',img='sparklers.jpg',gal=['balloons-group.jpg','toast.jpg','sparklers-2.jpg'],
  short='Дні народження та зустрічі друзів з квізом як головною розвагою.',
  lead='День народження, зустріч друзів чи спільноти — квіз стає головною розвагою вечора, яку згадують ще довго. Підлаштуємо гру під ваших гостей і привід.',
  who='Для тих, хто святкує й хоче, щоб гості не сиділи по кутках, а грали, сміялися й знайомилися.',
  inc=['раунд про винуватця свята','формат під вашу кількість гостей','вдома, у ресторані чи на природі','святкова атмосфера й музика'],
  steps=[('Розкажіть про свято','Привід, кількість гостей, місце й дата.'),('Готуємо сюрпризи','Додаємо персональні питання про іменинника чи вашу компанію.'),('Святкуємо','Ведучий веде гру, гості змагаються командами.'),('Нагородження','Призи для переможців і спогади для всіх.')],
  cta=('Замовити квіз на свято','../../index.html#contact')),
 dict(slug='online-games',name='Онлайн-ігри',tag='онлайн',img='online-tv.jpg',gal=['online-laptop.jpg','ducks-table.jpg','game-ducks.jpg'],
  short='Квізи й міні-ігри в Zoom і соцмережах для віддалених команд.',
  lead='Для Zoom-івентів, соцмереж і команд, які працюють віддалено. Граємо через екран, тож відстань не заважає змагатися й сміятися разом.',
  who='Для віддалених і гібридних команд, онлайн-спільнот і тих, хто хоче пограти з друзями з різних міст і країн.',
  inc=['у Zoom чи іншій платформі','для гібридних і віддалених команд','міні-ігри для сторіс і соцмереж','короткі або повні формати'],
  steps=[('Заявка','Розповідаєте, скільки учасників і на якій платформі граєте.'),('Готуємо','Обираємо формат і раунди, що добре працюють онлайн.'),('Граємо','Ведучий проводить гру наживо через екран.'),('Результати','Оголошуємо переможців прямо в ефірі.')],
  cta=('Замовити онлайн-гру','../../index.html#contact')),
]
NAV_LINKS=[('Хто ми','index.html#about'),('Послуги','services/'),('Спробувати','round.html'),('Галерея','index.html#gallery'),('Ігри','game/'),('Спонсори','sponsors.html'),('Контакти','index.html#contact')]
def nav(pre,active='Послуги'):
    links=''.join(f'    <a{" class=\"active\"" if t==active else ""} href="{pre}{h}">{t}</a>\n' for t,h in NAV_LINKS)
    mob=''.join(f'  <a href="{pre}{h}">{t}</a>\n' for t,h in NAV_LINKS)
    return f'''<nav>
  <a class="brand" href="{pre}index.html">
    <img src="{pre}photos/logo-yellow.png" alt="UA Smart Quiz">
    <span>UA SMART QUIZ</span>
  </a>
  <div class="links">
{links}  </div>
  <div style="display:flex;align-items:center;gap:8px">
    <a class="btn btn-yellow" style="padding:12px 24px;font-size:14px" href="{pre}index.html#contact">Замовити квіз</a>
    <button class="burger" id="burger" aria-label="Меню"><i></i><i></i><i></i></button>
  </div>
</nav>
<div id="mobileMenu">
{mob}</div>
'''
EXTRA_CSS='''
.page{padding:120px 5vw 80px;max-width:1150px;margin:0 auto;position:relative}
.sec-label{font-family:'Caveat',cursive;font-weight:700;color:var(--yellow);font-size:26px;display:inline-block;transform:rotate(-2deg);margin-bottom:6px}
h1.ttl{font-size:clamp(30px,5vw,52px);font-weight:900;line-height:1.1;margin-bottom:14px}
h1.ttl em{font-style:normal;color:var(--yellow)}
.lead{color:var(--muted);font-size:clamp(15px,1.6vw,18px);line-height:1.6;max-width:720px}
.bubbles{display:flex;flex-wrap:wrap;justify-content:center;gap:40px 40px;margin:44px auto 0;max-width:860px}
.bubbles .bub{flex:0 1 240px}
@media(max-width:520px){.bubbles .bub{flex-basis:100%}}
.bub{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;cursor:pointer}
.bub .ring{display:block;flex:none;position:relative;width:min(210px,62vw);height:auto;aspect-ratio:1;border-radius:50%;padding:6px;background:conic-gradient(from 210deg,var(--yellow),var(--pink),var(--purple),var(--yellow));transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s;box-shadow:0 18px 50px rgba(139,92,246,.25)}
.bub .ring img{display:block;width:100%;height:100%;aspect-ratio:1;object-fit:cover;border-radius:50%;border:4px solid var(--bg)}
.bub .tag{position:absolute;top:6%;right:-4%;background:rgba(12,10,16,.8);backdrop-filter:blur(6px);border-radius:12px;padding:4px 12px;font-family:'Caveat';font-size:21px;color:var(--yellow);transform:rotate(6deg);transition:transform .4s}
.bub:nth-child(even) .ring{transform:rotate(3deg)}.bub:nth-child(odd) .ring{transform:rotate(-3deg)}
.bub:hover .ring,.bub:focus-visible .ring{transform:scale(1.07) rotate(0);box-shadow:0 26px 70px rgba(255,209,0,.3)}
.bub:hover .tag{transform:rotate(-6deg) scale(1.1)}
.bub h3{font-size:17px;color:var(--yellow)}
.bub p{font-size:14px;color:var(--muted);line-height:1.45;max-width:240px}
.bub .go{font-size:13px;font-weight:700;color:var(--white);border-bottom:2px solid rgba(255,209,0,.4);padding-bottom:1px}
.hero{display:grid;grid-template-columns:1.05fr .95fr;gap:40px;align-items:center}
@media(max-width:860px){.hero{grid-template-columns:1fr;gap:26px}}
.hero .ph{position:relative;border-radius:50%;padding:7px;aspect-ratio:1;max-width:420px;width:100%;justify-self:center;background:conic-gradient(from 210deg,var(--yellow),var(--pink),var(--purple),var(--yellow));box-shadow:0 30px 80px rgba(139,92,246,.3)}
.hero .ph img{width:100%;height:100%;object-fit:cover;border-radius:50%;border:5px solid var(--bg)}
.hero .ph .tag{position:absolute;top:8%;right:2%;background:rgba(12,10,16,.8);border-radius:14px;padding:6px 16px;font-family:'Caveat';font-size:26px;color:var(--yellow);transform:rotate(6deg)}
.back{display:inline-flex;gap:6px;align-items:center;color:var(--muted);font-size:14px;margin-bottom:16px}
.back:hover{color:var(--yellow)}
.btns{display:flex;gap:12px;flex-wrap:wrap;margin-top:24px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:15px 30px;border-radius:60px;font-weight:700;font-size:15px;transition:all .25s}
.btn-ghost{border:2px solid var(--purple);color:var(--white)}
.blocks{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:56px}
@media(max-width:760px){.blocks{grid-template-columns:1fr}}
.box{background:var(--bg2);border:1px solid rgba(255,255,255,.08);border-radius:24px;padding:26px}
.box h2{font-size:19px;margin-bottom:14px;color:var(--yellow)}
.box p{color:#d9d3ea;line-height:1.6;font-size:15px}
.box ul{list-style:none;display:flex;flex-direction:column;gap:10px}
.box li{position:relative;padding-left:28px;color:#efeaf8;line-height:1.45;font-size:15px}
.box li::before{content:"✓";position:absolute;left:0;top:0;width:20px;height:20px;border-radius:50%;background:var(--yellow);color:#141019;font-weight:900;font-size:12px;display:grid;place-items:center}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:20px}
@media(max-width:900px){.steps{grid-template-columns:1fr 1fr}}@media(max-width:480px){.steps{grid-template-columns:1fr}}
.step{background:var(--bg2);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:22px 18px}
.step .n{width:36px;height:36px;border-radius:50%;background:var(--purple);display:grid;place-items:center;font-family:'Unbounded';font-weight:800;margin-bottom:12px}
.step h3{font-size:15px;margin-bottom:6px}.step p{color:var(--muted);font-size:14px;line-height:1.5}
h2.sub{font-size:clamp(20px,2.6vw,28px);margin-top:60px}
.gal{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:20px}
@media(max-width:600px){.gal{grid-template-columns:1fr 1fr}.gal img:last-child{grid-column:span 2}}
.gal img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:18px}
.others{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.others a{display:flex;align-items:center;gap:10px;background:var(--bg2);border:1px solid rgba(255,255,255,.1);border-radius:50px;padding:6px 16px 6px 6px;font-size:14px;transition:all .25s}
.others a:hover{border-color:var(--yellow);transform:translateY(-3px)}
.others img{width:34px;height:34px;border-radius:50%;object-fit:cover}
footer{border-top:1px solid rgba(255,255,255,.08);padding:34px 5vw;text-align:center;color:var(--muted);font-size:14px}
footer .script{color:var(--yellow);font-size:24px;display:block;margin-bottom:8px}
.cta{margin-top:60px;text-align:center;background:linear-gradient(135deg,#1b1430,#141020);border:2px solid rgba(139,92,246,.4);border-radius:30px;padding:40px 24px}
.cta h2{font-size:clamp(20px,3vw,30px);margin-bottom:10px}.cta p{color:var(--muted);margin-bottom:6px}
'''
def page(title,desc,pre,body):
    return f'''<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="icon" href="{pre}photos/logo-yellow.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@300;400;600;800;900&family=Rubik:wght@300;400;500;700&family=Caveat:wght@500;700&display=swap" rel="stylesheet">
<style>{base_css}{EXTRA_CSS}</style>
</head>
<body>
{nav(pre)}
{body}
<footer>
  <span class="script">Where knowledge meets fun!</span>
  © <span id="year"></span> UA Smart Quiz • Зроблено з любов'ю і кря-енергією
</footer>
<script>
document.getElementById('year').textContent=new Date().getFullYear();
const burger=document.getElementById('burger'),mm=document.getElementById('mobileMenu');
burger.addEventListener('click',()=>{{burger.classList.toggle('open');mm.classList.toggle('open')}});
mm.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{{burger.classList.remove('open');mm.classList.remove('open')}}));
</script>
<script src="/widget/usq-widget.js?v=1" defer></script>
</body>
</html>
'''
os.makedirs(f'{ROOT}/services',exist_ok=True)
bubs=''.join(f'''    <a class="bub" href="{s['slug']}/"><span class="ring"><img src="../photos/{s['img']}" alt="{s['name']}" loading="lazy"><span class="tag">{s['tag']}</span></span><h3>{s['name']}</h3><p>{s['short']}</p><span class="go">Детальніше →</span></a>\n''' for s in SV)
hub=f'''<main class="page">
  <span class="sec-label">що ми проводимо?</span>
  <h1 class="ttl">Наші <em>послуги</em></h1>
  <p class="lead">Обери формат — і подивись, як це працює. Не знайшов свого? Напиши нам, і ми придумаємо гру саме під вашу подію.</p>
  <div class="bubbles">
{bubs}  </div>
  <div class="cta"><h2>Є подія? Зробимо з неї квіз!</h2><p>Розкажіть про дату, кількість гостей і привід — ми запропонуємо формат.</p><div class="btns" style="justify-content:center"><a class="btn btn-yellow" href="../index.html#contact">Замовити квіз</a><a class="btn btn-ghost" href="../register/">Найближча відкрита гра</a></div></div>
</main>'''
open(f'{ROOT}/services/index.html','w').write(page('Послуги - UA Smart Quiz','Квізи від UA Smart Quiz: відкриті ігри, тематичні квізи, корпоративи, приватні свята й онлайн-ігри.','../',hub))
for s in SV:
    os.makedirs(f"{ROOT}/services/{s['slug']}",exist_ok=True)
    inc=''.join(f'<li>{x}</li>' for x in s['inc'])
    steps=''.join(f'<div class="step"><div class="n">{i+1}</div><h3>{a}</h3><p>{b}</p></div>' for i,(a,b) in enumerate(s['steps']))
    gal=''.join(f'<img src="../../photos/{g}" alt="{s["name"]} — UA Smart Quiz" loading="lazy">' for g in s['gal'])
    others=''.join(f'<a href="../{o["slug"]}/"><img src="../../photos/{o["img"]}" alt="">{o["name"]}</a>' for o in SV if o is not s)
    ctaT,ctaH=s['cta']
    body=f'''<main class="page">
  <a class="back" href="../">← Усі послуги</a>
  <div class="hero">
    <div>
      <span class="sec-label">{s['tag']}</span>
      <h1 class="ttl">{s['name']}</h1>
      <p class="lead">{s['lead']}</p>
      <div class="btns"><a class="btn btn-yellow" href="{ctaH}">{ctaT}</a><a class="btn btn-ghost" href="../../index.html#contact">Поставити питання</a></div>
    </div>
    <div class="ph"><img src="../../photos/{s['img']}" alt="{s['name']}"><span class="tag">{s['tag']}</span></div>
  </div>
  <div class="blocks">
    <div class="box"><h2>Для кого</h2><p>{s['who']}</p></div>
    <div class="box"><h2>Що входить</h2><ul>{inc}</ul></div>
  </div>
  <h2 class="sub">Як це відбувається</h2>
  <div class="steps">{steps}</div>
  <h2 class="sub">Як це виглядає</h2>
  <div class="gal">{gal}</div>
  <div class="cta"><h2>Хочете такий формат?</h2><p>Напишіть нам — відповімо й підберемо формат.</p><div class="btns" style="justify-content:center"><a class="btn btn-yellow" href="{ctaH}">{ctaT}</a></div></div>
  <h2 class="sub">Інші формати</h2>
  <div class="others">{others}</div>
</main>'''
    open(f"{ROOT}/services/{s['slug']}/index.html",'w').write(page(f"{s['name']} - UA Smart Quiz",s['lead'][:150],'../../',body))
print('done')
