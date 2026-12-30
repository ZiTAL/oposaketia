# Oposaketia: hurrengo agentearentzako erreleboa

Egoera egiaztatua: **2026-12-30, Europe/Madrid**. Dokumentu hau lanaren testuinguru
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

| Neurria | 2026-12-30eko balioa | Esanahia |
| --- | ---: | --- |
| Inbentarioko entitateak | 895 | 682 udalerri eta 213 erakunde |
| `pending` egoeran | 213 | 148 udalerri eta 65 erakunde; denek dute lehen berrikuspena |
| `connected-partial` egoeran | 610 | 504 udalerri eta 106 erakunde; estaldura partziala |
| Erregistratutako iturriak | 679 | `scripts/sources.ts` |
| Aldizkako iturriak | 334 | `scripts/recurring-sources.ts` |
| Katalogoko fitxak | 3256 | APIko uneko zenbaketa; alda daiteke |

2026-12-22ko `36bb101` erreleboaren ondoren **411 commit** gehitu dira
`d9c93ce` arte. 220 scraper-fitxategi berri daude, iturri erregistratuak
447tik 679ra eta aldizkakoak 102tik 334ra igo dira. `pending` entitateak
430etik 213ra jaitsi dira. Hainbat udal-konektore berri IVAPeko bilaketa
ofizialetik abiatu dira; erakundeetan, besteak beste, AEAT, DDFIP,
Cyberzaintza, Eustat, Correos, RENFE, Gendarmerie, SDIS 64, France Travail,
Emakunde eta Kontsumobide gehitu edo zabaldu dira. Xehetasun eta mugak
dagokien commit, proba eta inbentarioko berrikuspenean egiaztatu.
Commit guztiak ikusteko: `git log --oneline 36bb101..d9c93ce`.

`pending` egoerak ez du esan nahi deialdirik ez dagoenik. Lehen berrikuspena
eginda egon arren, atari zuzena blokeatuta edo estaldura osatu gabe egon
daiteke. `scripts/audit-inventory.ts`-ek katalogoko fitxen presentzia
zenbatzen du, baina ez du estaldura osoa frogatzen.

**Automatizazioaren bereizketa:** 2026-12-22an erabiltzaileak inbentarioa
lantzen zuen cron-a gelditzeko agindu zuen, eta geroago esplizituki eskatu zuen
`scripts/continue-inventory.py --loop` sarrera berriro aktibatzea. Crontab-ak
orduro, `:00` minutuan, exekutatzen du sarrera hori OpenCode bidez; `--check-only`
probak OpenCode CLIa erabilgarri dagoela egiaztatzen du. `oposaketia_scraper_1`
kontainerra martxan zegoen 2026-12-30ean, baina **ikus beheko hedapen-desadostasuna**.
`app`, `web` eta `db` kontainerrak ere martxan eta APIa osasuntsu zeuden.
Cron-aren sarrerak `~/.config/oposaketia/inventory.env` kargatzen du;
sekretuak ez kopiatu. Scheduler-ak OpenCode erabiltzen du, eta tokiko deploy-a
saltatzen du `--deploy-local` esplizituki eman ezean.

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

**2026-12-30ean 1. zikloa amaituta zegoen (430/430 saiakera);** cron-ak ez zuen
entitate berririk hautatzen. `git pull --ff-only`-ek `main` adarra `d9c93ce`-ra
ekarri zuen; ordura arte logean `main` eta `origin/main` desberdinak zirelako
saltatutako exekuzioak ageri ziren.

### Azken commit-aren hedapen-desadostasuna

`d9c93ce` commit-ak (`README.md`, `docker/docker-compose.yml`) scraper
kontainerra `tail -f /dev/null` komandoarekin geldi uzteko eta hosteko cron-ak
`podman exec oposaketia_scraper_1 npm run scrape` **egunean behin 00:00etan**
abiarazteko asmoa ezarri du. 2026-12-30eko egiaztapenean, ordea, hosteko
`crontab`-ean **inbentarioaren orduko sarrera soilik** zegoen; ez zegoen
scraper-aren eguneroko sarrerarik. Gainera, martxan zegoen
`oposaketia_scraper_1` kontainerraren benetako komandoa oraindik
`npm run scrape:worker` zen: commit berria **ez zegoen hedatuta**. Horregatik,
READMEk deskribatutako eguneroko exekuzioa ez zen une hartako egoera erreala.
Hau berriro egiaztatu eta hedatze/cron konfigurazioa koordinatu behar da;
kontainerra berritu aurretik eguneko cron-a instalatuta dagoela ziurtatu,
bestela inportazio automatikoa geldituko da. «Iturriak» interfazeko testuak
oraindik sei orduko tartea dio eta erabakitako maiztasunarekin lerrokatu behar da.
READMEren hasierak ikasketak `localStorage`-n gordetzen direla ere badio;
ikasketen hautaketa kendu zenez, azalpen hori berrikusi behar da.

## Kodearen mapa

- `docs/inventory/municipalities.json` eta `institutions.json`: entitateak,
  egoerak, iturri ofizialak, berrikuspenak eta estaldura-mugak.
- `scripts/sources.ts`: APIan azaltzen diren iturrien erregistroa.
- `scripts/recurring-sources.ts`: aldizkako exekuzioaren zerrenda zuria.
- `scripts/scrapers/`: atari zehatzen parseatzaileak; `scripts/scrape.ts`-k
  lotzen eta datu-basean gordetzen ditu.
- `scripts/continue-inventory.py`: OpenCode bidezko inbentario-automatizazioa;
  cron bidez aktibo dago eta pending estaldura-zikloaren aurrerapena tokiko
  egoeran gordetzen du, baita hautaketa, worktree, egiaztapena eta push ere;
  tokiko deploy-ak `--deploy-local` aukera behar du.
- `src/app/api/v1/`, `src/lib/api/contracts.ts`, `src/lib/api/openapi.ts`:
  API publikoa eta Swagger kontratua.
- `src/components/sources-view.tsx`, `src/lib/i18n/messages.ts`: «Iturriak»
  interfazea eta hiru hizkuntzak.
- `docker/docker-compose.yml`: app, web, db eta scraper zerbitzuak.

## Hurrengo lana, lehentasunez

1. **Eguneroko scraper-cronaren migrazioa amaitu edo atzera bota:** goiko
   desadostasuna konpondu, scraper-ak datuak inportatzen jarraitzen duela
   egiaztatu, eta README/interfazeko maiztasuna benetako konfigurazioarekin
   lerrokatu. Inbentarioaren orduko cron-a beste mekanismo bat da.
2. **Aldizkako 334 konektoreak auditatu:** bakoitzak benetan aurkitzen al ditu
   etorkizuneko deialdiak? Prozesu finkoetara mugatutakoak `recurring-sources.ts`
   zerrendatik atera edo zerrenda ofizialaren parser orokor bihurtu.
   BOS konektorea horrela konpondu zen: 2026ko abenduan agertutako
   `ENT202605` audizio berria aurkitu eta 2027-01-24ko epea inportatu zuen.
3. **Artxiboko konektoreak zerrenda orokorrekin ordezkatu, probintzien
   hurrenkerari jarraituz.** `tvcp` dagoeneko zerrenda orokorretik aurkisten
   ditu ebazpen berriak eta aldizkako zerrendan dago. `ehu`, `osakidetza` eta
   `vitoria` OPE-urte jakinei lotuta daude oraindik. Ez sartu zerrenda zurian
   etorkizuneko deialdien aurkikuntza frogatu arte.
4. **213 `pending` entitateen estaldura hobetu:** dagoen berrikuspena irakurri
   lehenik, eta atari orokor erabilgarria edo beste bide ofizial egonkor bat
   bilatu. Eskuzko/robots/blokeatutako atariak hala adierazi. Iturri agregatuek
   egindako aurkikuntza ez da udalaren estaldura zuzen osoaren parekoa.
5. **Scraper-en erroreak eta datuen kalitatea jarraitu:** aurreko exekuzio batean
   Bizkaiko BAOko PDF batzuen estekek ez zuten PDF itzuli; `euskadi`-ren
   txostena berrikusi, eta ez asmatu ez dauden oinarriak edo gai-zerrendak.
   Plazo erlatiboak eta hizkuntza-eskakizun anbiguoak egiaztatu gabe utzi.
6. **Kontratuak eta interfazea eguneratzean** hiru hizkuntzetako testuak,
   Swagger eta API-probak batera eguneratu. Iturriaren `refreshMode`-k benetako
   exekuzioarekin bat etorri behar du.

## Lan egiteko eta egiaztatzeko jarraibideak

1. Hasi `git status --short`, `git log -1 --oneline` eta `crontab -l`
   begiratuz. `codex.sh` eta `opencode.sh` aurretik zeuden fitxategi
   **jarraitu gabeak** dira; ez ukitu eta ez gehitu commit-era. Ez kopiatu
   `docker/.env` edo bestelako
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
> jarraitu gabeko `codex.sh` eta `opencode.sh` fitxategiak. Egiaztatu
> `d9c93ce`-ko eguneko scraper-cronaren migrazioa: azken egiaztapenean
> cron-sarrera falta zen eta martxan zegoen kontainerra kode zaharrarekin zebilen.
