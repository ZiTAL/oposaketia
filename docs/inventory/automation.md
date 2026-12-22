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

`--loop` aukerak iturri bat amaitu ondoren hurrengo iturriarekin jarraitzen du.
OpenCode CLIa ez bada erabilgarri, saioa gelditzen da; orduko cron-ak berriro
saiatuko da. Blokeo bakar batek saio osoa babesten du, orduko exekuzioek elkar
ez zapaltzeko. Akats batek begizta eteten du hurrengo orduko saiakerara arte.
Lehenik, oraindik berrikusi gabeko `pending` sarrerak aukeratzen dira. Saioak
aldaketarik egiten ez badu, sarrera 24 orduz atzeratzen da. Lehen berrikuspen
guztiak amaitzean, bigarren faseak dagoeneko berrikusita baina estaldura
`pending` duten entitateak lantzen ditu. Deialdi edo oinarri ofizialen aztarnak
dituztenak lehenesten dira; blokeatutako atariak amaierarako uzten dira.
Bigarren fasean ez da aldaketa kosmetikorik egiten: deialdi edo agiri berriak
egiaztatzen badira soilik gehitzen da scraper-a edo eguneratzen da inbentarioa.
Udalerrien jarraipena erregistro ofizialeko kode eta izenetan oinarritzen da,
eta hurrenkera hau du: Bizkaia, Gipuzkoa, Araba, Nafarroa, Lapurdi, Behe
Nafarroa eta Zuberoa. Probintzia zehaztu gabeko udalerriak eta gainerako
erakundeak hurrenkera horren ondoren lantzen dira. Probintzia berean,
deialdi edo oinarri ofizialen aztarnak dituztenak lehenesten dira.
Saiakera bakoitza `~/.local/state/oposaketia/second-pass-candidates.json`
fitxategian gordetzen da. Sarrera bera ez da 30 egunetan berriro aukeratzen,
salbu bere berrikuspenaren ebidentzia aldatzen bada. Horrela, bigarren faseak
ez ditu emaitzarik gabeko bilaketak etengabe errepikatzen.

Esku-hartze bakoitzean inbentarioko iturri ofizial **bakarra** aztertzen da.
OpenCodek aldi baterako worktree batean lan egiten du. Berrikusitako gehikuntza
osoa eta commit bakarra badaude, scriptak `main` adarrera bidaltzen du eta
tokiko checkout-a eguneratzen du. Ondoren, Podmanen `app` eta `scraper` irudiak
behar denean berreraikitzen ditu, aldatutako zerbitzuak birsortzen ditu,
eta `/health` erantzuna egiaztatzen du. Datu-basea eta bolumen iraunkorrak ez
ditu birsortzen. Scraper berriak abioan hasten du lehen bilketa; fitxak bilketa
amaitutakoan agertzen dira. Akatsa edo saio erdiko muga gertatuz gero, ez da
push egiten. `codex.sh` fitxategi lokala ukitu gabe mantentzen da.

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
