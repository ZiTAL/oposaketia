# Oposaketia: hurrengo agentearentzako erreleboa

Egoera egiaztatua: **2026-12-22, Europe/Madrid**. Dokumentu hau lanaren testuinguru
eraginkorra da; kopuruak eta kanpoko atariak berriro egiaztatu behar dira lanean hasi aurretik.

## Helburua eta erabiltzailearen erabakiak

- Euskal Herriko enplegu publikoko deialdiak eta gai-zerrenda ofizialak bildu:
  Bizkaia, Gipuzkoa, Araba, Nafarroa, Lapurdi, Behe Nafarroa eta Zuberoa,
  **hurrenkera horretan** aztertuz udalerriak.
- Webgunea anonimoa da: ez dago konturik. Erabiltzailearen lehentasunak
  nabigatzaileko `localStorage`-n gorde daitezke. Ikasketen hautaketa kendu zen;
  erabiltzaileak berak bilatu behar ditu sarbide-baldintzak.
- Interfazea euskaraz, gaztelaniaz eta frantsesez dago; lehenetsitakoa euskara da.
  Probintzia, egoera eta kategoriako hautapenak anizkoitzak dira. Iparraldeko
  probintziak ere agertzen dira. Diseinuaren oinarriak: atzealde zuria, testu
  beltza, azentu berdeak eta ezabatze-ekintzetarako gorriak; `Beta` marka.
- «Iturriak» atalean erakundeak lehenik eta udalerriak probintziaka ondoren
  agertzen dira, bilaketa batekin. Iturriek `recurring`, `archive` edo `manual`
  egoera erakusten dute. Bilatzailea bereiz mantendu behar da.
- API publikoa **ingelesezko izen eta kontratuekin** dago `/api/v1` bidean;
  Swagger `/api/docs` bidean dago. Hedapen-fitxategia
  `docker/docker-compose.yml` da; tokian Podman erabiltzen da.
- GitHubeko gordailua publikoa da: `ZiTAL/oposaketia`. Dokumentazioa euskaraz
  mantendu. Egiaztatutako urratsak `zital
  <2283548+ZiTAL@users.noreply.github.com>` egilearekin commit eta push egin
  izan dira. Commit, push eta deploy egiteko baimena aurreko eskaeretan eman zen;
  bestelako kanpoko ekintzak ez dira baimen horretatik ondorioztatu behar.

## Scraper-en arau nagusia

Automatikoki exekutatzen den konektore batek **zerrenda, feed edo bilaketa
ofizial batetik** deialdi berriak aurkitu behar ditu, kodea aldatu gabe.
Deialdi, PDF, lanpostu, urte edo gaurko eskaintza multzo finko bati lotutako
konektorea ez da aldizka exekutatu behar. Deialdi historikoak datu-basean
mantendu daitezke, baina ez dira behin eta berriro kontsultatu behar. Atari
ofizialak ez badu zerrenda erabilgarririk, jaso egiaztatutako muga inbentarioan;
ez aldarrikatu estaldura osoa. Xehetasunak [AGENTS.md](../AGENTS.md) fitxategian.

`scripts/scrape.ts`-en `all` aukerak
`scripts/recurring-sources.ts`-ko IDak soilik exekutatzen ditu. Konektore
berrerabilgarri berria bertan **erregistratu**, bestela ez du txandakako
langileak erabiliko. `SCRAPE_SOURCES=<id>` eskuzko egiaztapen puntuala egiteko
erabil daiteke. `saveCalls`-ek datuak eguneratzen ditu, ez ditu beste fitxak
ezabatzen. `src/app/api/v1/sources/route.ts`-k `refreshMode` argitaratzen du.

## Egungo egoera

| Neurria | 2026-12-22ko balioa | Esanahia |
| --- | ---: | --- |
| Inbentarioko entitateak | 895 | 682 udalerri eta 213 erakunde |
| `pending` egoeran | 430 | 330 udalerri eta 100 erakunde; denek dute lehen berrikuspena |
| Erregistratutako iturriak | 447 | `scripts/sources.ts` |
| Aldizkako iturriak | 102 | `scripts/recurring-sources.ts` |
| Katalogoko fitxak | 3113 | APIko uneko zenbaketa; alda daiteke |

`pending` egoerak ez du esan nahi deialdirik ez dagoenik. Lehen berrikuspena
eginda egon arren, atari zuzena blokeatuta edo estaldura osatu gabe egon
daiteke. `scripts/audit-inventory.ts`-ek katalogoko fitxen presentzia
zenbatzen du, baina ez du estaldura osoa frogatzen.

**Automatizazioaren bereizketa:** 2026-12-22an erabiltzaileak inbentarioa
lantzen zuen cron-a gelditzeko agindu zuen, eta geroago esplizituki eskatu zuen
`scripts/continue-inventory.py --loop` sarrera berriro aktibatzea. Crontab-ak
orduro, `:00` minutuan, exekutatzen du sarrera hori OpenCode bidez; `--check-only`
probak OpenCode CLIa erabilgarri dagoela egiaztatzen du. `oposaketia_scraper_1`
kontainerra martxan dago: erregistratutako iturriak sei orduko tartearekin
kontsultatzen ditu. `app`, `web` eta `db` kontainerrak ere martxan eta APIa
osasuntsu zeuden. `main` adarreko azken scheduler commit-ak OpenCode erabiltzen
du, eta crontabeko sarrera aktibo dago.

Cron-aren aurreko hautatzaileak 30 eguneko atzerapena aplikatzen zuen bigarren
berrikuspenen ondoren, eta horregatik `pending` hautagairik gabe geratu zen.
2026-12-22an erabiltzaileak argitu zuen helburua pending entitate guztiak
berriz aztertzea dela. Scheduler berriak `~/.local/state/oposaketia/pending-cycle.json`
egoera lokala erabiltzen du eta zikloan oraindik saiatu gabeko pending entitateak
aukeratzen ditu; 30 eguneko bigarren berrikuspenen atzerapena ez da hautaketarako
erabiltzen. Amaitutako berrikuspen-saiakera ez da estaldura osoaren froga:
entitatea `pending` gera daiteke. Aurreko
`~/.local/state/oposaketia/second-pass-candidates.json` fitxategia historia
lokal gisa mantentzen da, baina ez du ziklo berria blokeatzen.

## Kodearen mapa

- `docs/inventory/municipalities.json` eta `institutions.json`: entitateak,
  egoerak, iturri ofizialak, berrikuspenak eta estaldura-mugak.
- `scripts/sources.ts`: APIan azaltzen diren iturrien erregistroa.
- `scripts/recurring-sources.ts`: aldizkako exekuzioaren zerrenda zuria.
- `scripts/scrapers/`: atari zehatzen parseatzaileak; `scripts/scrape.ts`-k
  lotzen eta datu-basean gordetzen ditu.
- `scripts/continue-inventory.py`: OpenCode bidezko inbentario-automatizazioa;
  cron bidez aktibo dago eta pending estaldura-zikloaren aurrerapena tokiko
  egoeran gordetzen du, baita hautaketa, worktree, egiaztapena, push eta deploy ere.
- `src/app/api/v1/`, `src/lib/api/contracts.ts`, `src/lib/api/openapi.ts`:
  API publikoa eta Swagger kontratua.
- `src/components/sources-view.tsx`, `src/lib/i18n/messages.ts`: «Iturriak»
  interfazea eta hiru hizkuntzak.
- `docker/docker-compose.yml`: app, web, db eta scraper zerbitzuak.

## Hurrengo lana, lehentasunez

1. **Aldizkako 101 konektoreak auditatu:** bakoitzak benetan aurkitzen al ditu
   etorkizuneko deialdiak? Prozesu finkoetara mugatutakoak `recurring-sources.ts`
   zerrendatik atera edo zerrenda ofizialaren parser orokor bihurtu.
   BOS konektorea horrela konpondu zen: 2026ko abenduan agertutako
   `ENT202605` audizio berria aurkitu eta 2027-01-24ko epea inportatu zuen.
2. **Artxiboko konektoreak zerrenda orokorrekin ordezkatu, probintzien
   hurrenkerari jarraituz.** `tvcp` dagoeneko zerrenda orokorretik aurkisten
   ditu ebazpen berriak eta aldizkako zerrendan dago. `ehu`, `osakidetza` eta
   `vitoria` OPE-urte jakinei lotuta daude oraindik. Ez sartu zerrenda zurian
   etorkizuneko deialdien aurkikuntza frogatu arte.
3. **430 `pending` entitateen estaldura hobetu:** dagoen berrikuspena irakurri
   lehenik, eta atari orokor erabilgarria edo beste bide ofizial egonkor bat
   bilatu. Eskuzko/robots/blokeatutako atariak hala adierazi. Iturri agregatuek
   egindako aurkikuntza ez da udalaren estaldura zuzen osoaren parekoa.
4. **Scraper-en erroreak eta datuen kalitatea jarraitu:** azken exekuzioan
   Bizkaiko BAOko PDF batzuen estekek ez zuten PDF itzuli; `euskadi`-ren
   txostena berrikusi, eta ez asmatu ez dauden oinarriak edo gai-zerrendak.
   Plazo erlatiboak eta hizkuntza-eskakizun anbiguoak egiaztatu gabe utzi.
5. **Kontratuak eta interfazea eguneratzean** hiru hizkuntzetako testuak,
   Swagger eta API-probak batera eguneratu. Iturriaren `refreshMode`-k benetako
   exekuzioarekin bat etorri behar du.

## Lan egiteko eta egiaztatzeko jarraibideak

1. Hasi `git status --short`, `git log -1 --oneline` eta `crontab -l`
   begiratuz. `codex.sh` aurretik zegoen fitxategi **jarraitu gabea** da;
   ez ukitu eta ez gehitu commit-era. Ez kopiatu `docker/.env` edo bestelako
   sekreturik dokumentuetara.
2. Next.js fitxategiak editatu aurretik, irakurri dagokion gida
   `node_modules/next/dist/docs/` barruan, [AGENTS.md](../AGENTS.md)-k agintzen
   duen bezala. Nabigatzaileko eta APIko izenak ez nahastu.
3. Konektore bakoitzean, egiaztatu zerrenda ofiziala eta benetako oinarriak;
   idatzi aldatzen den eskaintza bat aurkituko lukeen proba fokalizatua.
   Erabilgarriak: `npx tsx --test tests/<iturri>.test.ts`,
   `npm run typecheck`, `npm test` eta `npm run inventory:audit`.
4. `SCRAPE_SOURCES=<id> npm run scrape`-k konektore bat bakarrik egiaztatzen
   du. Datu-base gabe, `data/imports/`-era esportatzen du. Datu-basearekin,
   fitxak gordetzen ditu. Ekoizpeneko bideak eta edukia berriro egiaztatu.
5. Eskatutako aldaketak amaitu eta probatu ondoren, commit eta push egin
   `zital` nortasunarekin. Kodea hedatzea beharrezkoa bada,
   `python3 scripts/continue-inventory.py --deploy-only` erabil daiteke;
   horrek kontainerrak eraiki eta osasun-proba egiten du, baina **ez** du
   inbentarioko `--loop` berrabiarazten. Zerbitzua gelditzeko behar den denbora
   kontuan hartu; scraper-aren ziklo luze bat martxan egon daiteke.

## Hurrengo agenteari emateko prompt laburra

> Irakurri lehenik `AGENTS.md` eta `docs/AGENT-HANDOFF.md`. Jarraitu
> Oposaketia proiektuarekin: auditatu aldizkako scraper-ak eta ordezkatu
> deialdi historiko bakarreko konektoreak zerrenda ofizialetatik deialdi
> berriak aurkitzen dituzten konektoreekin, Bizkaia → Gipuzkoa → Araba →
> Nafarroa → Lapurdi → Behe Nafarroa → Zuberoa hurrenkeran. Egin urrats
> egiaztatu bakoitzeko commit eta push `zital` nortasunarekin. Inbentarioaren
> cron-loopa (`scripts/continue-inventory.py --loop`) 2026-12-22an berriro
> aktibatu zen erabiltzailearen baimen esplizituarekin eta OpenCode bidez
> exekutatzen da (Codex erabili gabe); ez gelditu ez birkonfiguratu baimen
> berririk gabe. Mantendu webgunearen anonimotasuna, API ingelesez,
> interfazearen hiru hizkuntzak eta iturri historikoen fitxak. Ez ukitu
> jarraitu gabeko `codex.sh`.
