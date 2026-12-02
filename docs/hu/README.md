# Radar – magyar változat (1. fázis)

Ez a fork a [Radar](https://github.com/Scognamiglio1969/radar-intelligence) nyílt forrású médiafigyelőt
alakítja át magyar online sajtó figyelésére. Az eredeti funkciók változatlanul megmaradnak.

## Mi változott

| Terület | Változás |
|---|---|
| Google News | Magyar kiadás (`hl=hu`, `gl=HU`). Projektben a **Hungarian** nyelvet vagy a **Hungary** országot kell bejelölni. |
| AI által írt szövegek | Napi összefoglaló, narratívák, Álláspont stb. **magyarul** is készülhetnek (🇭🇺 zászló az „AI writes in” kapcsolón). |
| Felület | Magyar felületi nyelv (🇭🇺 zászló). A még le nem fordított szövegek angolul jelennek meg. |
| Fordítás | Az említések magyarra is fordíthatók. |
| RSS | Projektenként legfeljebb **150** csatorna (eddig 15), egyszerre 8 letöltéssel. Állítható: `RSS_MAX_FEEDS`, `RSS_CONCURRENCY`. |
| RSS-szűrés | Egy hírportál csatornájából csak azok a cikkek kerülnek be, amelyek címében vagy kivonatában valamelyik kulcsszó **szó elején** szerepel – toldalékkal is („MOL” → „MOL-nál”, „Mollal”), ékezettől függetlenül. Korábban a csatorna minden cikke bekerült. Kikapcsolható: `RSS_FILTER=0`. |
| Források kikapcsolása | `RADAR_DISABLED_SOURCES`: az egész telepítésre kikapcsolja a felsorolt forrásokat (pl. Bluesky, Mastodon, Hacker News, arXiv). |
| Megőrzés | A begyűjtött említések megőrzési ideje állítható: `RADAR_RETENTION_DAYS` (alapértelmezés 90 nap). |
| Gyűjtés gyakorisága | Új végpont: `/api/cron/collect` – gyors gyűjtés és riasztás, 15 percenként. A napi összefoglaló továbbra is reggel készül. |
| Saját szerver | `Dockerfile` + `docker-compose.yml`: Postgres + alkalmazás + ütemező. Saját Postgres támogatása (`pg` meghajtó). |
| Betűtípus | `latin-ext` betűkészlet, hogy az ő/ű is a rendes betűtípussal jelenjen meg. |

## Telepítés saját szerverre (Docker)

Kell hozzá: Docker és Docker Compose.

```bash
git clone https://github.com/<felhasznalonev>/radar-intelligence.git
cd radar-intelligence
cp .env.example .env
```

A `.env` fájlban legalább ezeket töltsd ki:

```ini
SESSION_SECRET=<hosszú véletlen szöveg, pl. openssl rand -hex 32>
CRON_SECRET=<másik hosszú véletlen szöveg>
POSTGRES_PASSWORD=<adatbázis-jelszó>
ADMIN_EMAIL=te@ceged.hu
ADMIN_PASSWORD=<első belépési jelszó>
ANTHROPIC_API_KEY=<AI-kulcs>            # vagy később a felületen: Settings → Budget
API_BUDGET_USD=30                         # havi AI-költségkeret USD-ben
RADAR_RETENTION_DAYS=730                  # 2 év archívum
RADAR_COLLECT_MINUTES=15
RADAR_TZ=Europe/Budapest
RADAR_DISABLED_SOURCES=bluesky,mastodon,hackernews,arxiv,sec-edgar,lemmy,stackexchange,github
APP_URL=https://radar.ceged.hu
```

Indítás:

```bash
docker compose up -d --build
docker compose logs -f scheduler   # látszik, mikor fut a gyűjtés
```

Az alkalmazás a `http://szerver:3000` címen érhető el. Éles használathoz tegyél elé HTTPS-t
(pl. Caddy vagy nginx).

## Első projekt beállítása

1. Lépj be az admin fiókkal, és válts magyar felületre (🇭🇺).
2. **Projektek → Új projekt**:
   - kulcsszavak (pl. cégnév, márkák, vezetők neve),
   - nyelv: **Hungarian**, ország: **Hungary**,
   - **RSS/Atom feeds**: másold be a [`rss-forrasok.txt`](rss-forrasok.txt) tartalmát.
3. Az „AI writes in” kapcsolón válaszd a 🇭🇺 zászlót.

## Magyar RSS-források

A [`rss-forrasok.txt`](rss-forrasok.txt) 23 ellenőrzött csatornát tartalmaz (2026. 12. 02-án mindegyik friss
cikkeket adott): országos hírportálok, gazdasági lapok, a Media1, a Qubit és három regionális lap.

**Nincs működő RSS-csatornája** (vagy az automatikus letöltést tiltja): Origo, RTL, Hirado.hu,
Mandiner (a csatornája szeptember óta nem frissül), HírTV, Ripost, Pesti Srácok, G7, Mérce, Forbes,
Kreatív, Nemzeti Sport. A 24.hu és a Blikk csatornája böngészőből megnyílik, de a tesztben elutasította
a szerveroldali letöltést – a saját szervereden érdemes kipróbálni. Ezek cikkei a **Google News**
forráson keresztül is bejönnek (címmel és rövid kivonattal, teljes szöveg nélkül).

## Vercel

A Vercel-telepítés továbbra is működik (`vercel.json`), de az ingyenes csomag naponta egy
ütemezett futást enged. A 15 percenkénti gyűjtéshez saját szerver kell, vagy egy külső ütemező,
amely `Authorization: Bearer <CRON_SECRET>` fejléccel hívja a `/api/cron/collect` címet.

## Következő lépések (2. fázis)

- Nyomtatott sajtó: PDF/e-lap feldolgozása OCR-rel (Docling), lapszám és oldalszám szerint.
- Pontosabb magyar kulcsszóillesztés: a szó eleji egyezés a rövid neveknél még téves találatot ad
  (a „MOL” a „Molnár” szót is megtalálja). Megoldás: kizáró szavak a projektben már most,
  később szótőelemzés (HuSpaCy) vagy AI-alapú relevanciaszűrés.
- Az RSS-szűrés jelenleg a csatorna kivonatát nézi; a teljes cikkszövegre is kiterjeszthető.
- A felület további részeinek fordítása.
