# Inbentarioaren jarraipen automatikoa

`scripts/continue-inventory.py` scriptak OpenCode CLIaren prestutasuna
egiaztatzen du (`opencode --version`) eta `opencode run --standalone --auto
--archived` abiarazten du aldi baterako worktree bakoitzeko. OpenCodek ez du
Codexen erabilera-kuota kontsultatzeko baliokiderik; CLIa ez bada abiarazten,
saioa ez da hasten eta ez da Git eragiketarik egiten. Hornitzailearen muga edo
errore bat gertatzen bada, `opencode run` ez-zero kodearekin amaitzen da eta
scriptak ez du push egiten; hurrengo orduko cron-saiakerak berriro probatuko du.

Modeloa `OPENCODE_INVENTORY_MODEL` ingurune-aldagaiarekin hautatzen da; lehenetsia
`opencode-go/deepseek-v4.1-flash` da.

`--loop` aukerak pending entitateen estaldura-ziklo aktiboan jarraitzen du,
OpenCodek huts egin edo hornitzailearen muga jo arte, edo zikloko hautagai
guztiek berrikuspen-saiakera bat izan arte. Saiakera bat bakarrik osatutzat
markatzen da OpenCodek garbi amaitu eta, dagokionean, commit-a push egin
ondoren. OpenCode huts egiten badu, worktreea zikina bada edo push-ak huts
egiten badu, entitatea ez da osatutzat markatzen eta hurrengo cron-saiakerak
berriz hartzen du. Blokeo bakar batek saio osoa babesten du, orduko exekuzioek
elkar ez zapaltzeko.

Zikloaren egoera `~/.local/state/oposaketia/pending-cycle.json` fitxategi
pribatuan gordetzen da. Ziklo berriak une horretan `pending` dauden entitateak
hartzen ditu; gero `pending` bihurtzen direnak ere gehitzen dira. Udalerriak
Bizkaia, Gipuzkoa, Araba, Nafarroa, Lapurdi, Behe Nafarroa eta Zuberoa
hurrenkeran lantzen dira; ondoren probintzia zehaztu gabeko udalerriak eta
erakundeak. Deialdi edo oinarri ofizialen aztarnak dituztenak lehenesten dira.
Zikloak `x/y reviewed` aurrerapena idazten du. Amaitutako berrikuspenaren
ebidentzia aldatzen bada, entitatea berriro ilaran sartzen da.

Saiakera amaitzeak ez du esan nahi entitatearen estaldura osoa denik edo
`pending` egoeratik atera daitekeenik. Iturri egokia aurkitzen ez bada,
blokeatuta badago edo estaldura partziala bada, hori dokumentatu eta entitatea
`pending` gera daiteke; zikloak berrikuspen-saiakera guztiak egin ondoren
geldituko da, eta ez du emaitzarik gabeko bilaketa bera orduro errepikatuko.
`second-pass-candidates.json` aurreko scheduler-aren historia da eta ez du
ziklo berriko hautaketa blokeatzen.

Esku-hartze bakoitzean inbentarioko iturri ofizial **bakarra** aztertzen da.
OpenCodek aldi baterako worktree batean lan egiten du. Berrikusitako gehikuntza
osoa eta commit bakarra badaude, scriptak `main` adarrera bidaltzen du eta
tokiko checkout-a eguneratzen du. Ondoren, Podmanen `app` eta `scraper` irudiak
behar denean berreraikitzen ditu, aldatutako zerbitzuak birsortzen ditu,
eta `/health` erantzuna egiaztatzen du. Datu-basea eta bolumen iraunkorrak ez
ditu birsortzen. Scraper berriak abioan hasten du lehen bilketa; fitxak bilketa
amaitutakoan agertzen dira. Akatsa edo saio erdiko muga gertatuz gero, ez da
push egiten. `codex.sh` fitxategi lokala ukitu gabe mantentzen da.
Hosteko `scripts/continue-inventory.py` schedulerra aldatzeak ez du edukiontzirik
berreraikitzea eskatzen; crontabeko hurrengo exekuzioak eguneratutako kodea
erabiltzen du.

Dokumentazio hutseko berrikuspenek ez dute exekutatzen ari den kodea aldatzen,
eta ez dute edukiontzirik berreraikitzen. Scraper-aren kodea soilik aldatu bada,
`scraper` edukiontzia bakarrik berreraikitzen da. Web-kodea aldatu bada,
`app`, `scraper` eta `web` berreraikitzen dira. Lehenik `scraper`-aren uneko
bilketa amaitzeko itxaroten da, webgunea martxan dela; ondoren bakarrik
birsortzen dira behar diren zerbitzuak.

Podman Compose 1.3.0 bertsioan `--force-recreate` aukerak menpekotasunak ere
ukitu ditzake. Scriptak Compose konfigurazioaren aldi baterako kopia pribatu
bat sortzen du, `db` berrabiaraztea saihesteko; datu-basearen edukiontzia eta
bolumena martxan mantentzen dira.

Push egin eta hedapenak huts egiten badu, commit-a `pending-deploy` fitxategian
markatzen da. Hurrengo exekuzioan hedapena berriro saiatzen da beste iturri bat
landu aurretik. OpenCode CLIa ez badago erabilgarri edo saioak huts egiten badu,
exekuzio horrek ere ez du ezer egiten.

Makina honetako erabiltzailearen cron-ak orduro, `:00` minutuan, exekutatzen du:

```cron
0 * * * * PATH=/opt/node/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 /home/projects/oposaketia/scripts/continue-inventory.py --loop >> /home/iban/.local/state/oposaketia/inventory.log 2>&1
```

Egoera eskuz egiaztatzeko, ezer aldatu gabe:

```sh
python3 scripts/continue-inventory.py --check-only
crontab -l
tail -n 80 ~/.local/state/oposaketia/inventory.log
```

Huts egindako hedapena eskuz errepikatzeko, OpenCode saioa abiatu gabe:

```sh
python3 scripts/continue-inventory.py --deploy-only
```

Cron-ak erabiltzaile beraren OpenCode CLIa eta OpenCode Go saioa, GitHub-erako
sarbidea eta `/opt/node/bin` PATHean behar ditu. Sare-proxyaren konfigurazioa
eta aukerako modeloa erabiltzailearen `~/.config/oposaketia/inventory-env.json`
fitxategi pribatuan dago; ez da biltegian gordetzen. Irudiak eraikitzeko
dokumentatutako `npm_ca` sekretua erabiltzen da, CA fitxategia konfiguratuta
badago.
