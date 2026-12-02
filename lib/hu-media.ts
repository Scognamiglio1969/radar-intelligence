// ---------------------------------------------------------------------------
// Magyar lapregiszter: melyik webcím melyik laphoz tartozik, és van-e
// nyomtatott kiadása.
//
// Miért kell: egy hírportál RSS-csatornája technikailag ugyanolyan, mint egy
// nyomtatott napilap online kiadásáé, a sajtófigyelésben viszont más a súlyuk —
// a nyomtatott lap megjelenését a riportban külön kell látni. Az RSS-csatlakozó
// a csatorna címe alapján itt nézi meg, hogy a cikk "print" (nyomtatott lap
// online kiadása) vagy "rss" (csak online) forrásként kerüljön be.
//
// Bővíteni egyszerű: új sor a MEDIA listában. A host a www. nélküli domain.
// ---------------------------------------------------------------------------

export type Medium =
  | 'napilap'         // országos nyomtatott napilap
  | 'megyei napilap'  // regionális nyomtatott napilap
  | 'hetilap'         // nyomtatott hetilap
  | 'magazin'         // nyomtatott magazin (heti/havi)
  | 'online';         // csak online

export type MediaOutlet = {
  /** www. nélküli domain, pl. "nepszava.hu" */
  host: string;
  /** A lap neve, ahogy a riportban megjelenik */
  name: string;
  medium: Medium;
};

export const MEDIA: MediaOutlet[] = [
  // Országos napilapok
  { host: 'nepszava.hu', name: 'Népszava', medium: 'napilap' },
  { host: 'magyarnemzet.hu', name: 'Magyar Nemzet', medium: 'napilap' },
  { host: 'vg.hu', name: 'Világgazdaság', medium: 'napilap' },
  { host: 'blikk.hu', name: 'Blikk', medium: 'napilap' },
  { host: 'nemzetisport.hu', name: 'Nemzeti Sport', medium: 'napilap' },
  { host: 'metropol.hu', name: 'Metropol', medium: 'napilap' },

  // Megyei napilapok
  { host: 'delmagyar.hu', name: 'Délmagyarország', medium: 'megyei napilap' },
  { host: 'kisalfold.hu', name: 'Kisalföld', medium: 'megyei napilap' },
  { host: 'bama.hu', name: 'Dunántúli Napló', medium: 'megyei napilap' },
  { host: 'veol.hu', name: 'Napló (Veszprém)', medium: 'megyei napilap' },
  { host: 'haon.hu', name: 'Hajdú-bihari Napló', medium: 'megyei napilap' },
  { host: 'boon.hu', name: 'Észak-Magyarország', medium: 'megyei napilap' },
  { host: 'szon.hu', name: 'Kelet-Magyarország', medium: 'megyei napilap' },
  { host: 'baon.hu', name: 'Petőfi Népe', medium: 'megyei napilap' },
  { host: 'beol.hu', name: 'Békés Megyei Hírlap', medium: 'megyei napilap' },
  { host: 'duol.hu', name: 'Dunaújvárosi Hírlap', medium: 'megyei napilap' },
  { host: 'feol.hu', name: 'Fejér Megyei Hírlap', medium: 'megyei napilap' },
  { host: 'heol.hu', name: 'Heves Megyei Hírlap', medium: 'megyei napilap' },
  { host: 'kemma.hu', name: '24 Óra (Komárom-Esztergom)', medium: 'megyei napilap' },
  { host: 'nool.hu', name: 'Nógrád Megyei Hírlap', medium: 'megyei napilap' },
  { host: 'sonline.hu', name: 'Somogyi Hírlap', medium: 'megyei napilap' },
  { host: 'szoljon.hu', name: 'Új Néplap', medium: 'megyei napilap' },
  { host: 'teol.hu', name: 'Tolnai Népújság', medium: 'megyei napilap' },
  { host: 'vaol.hu', name: 'Vas Népe', medium: 'megyei napilap' },
  { host: 'zaol.hu', name: 'Zalai Hírlap', medium: 'megyei napilap' },

  // Hetilapok
  { host: 'hvg.hu', name: 'HVG', medium: 'hetilap' },
  { host: 'hang.hu', name: 'Magyar Hang', medium: 'hetilap' },
  { host: 'magyarnarancs.hu', name: 'Magyar Narancs', medium: 'hetilap' },
  { host: 'nszo.hu', name: 'Népszabadság', medium: 'hetilap' },
  { host: 'mandiner.hu', name: 'Mandiner', medium: 'hetilap' },
  { host: 'figyelo.hu', name: 'Figyelő', medium: 'hetilap' },
  { host: 'magyarmezogazdasag.hu', name: 'Magyar Mezőgazdaság', medium: 'hetilap' },
  { host: 'budapester.hu', name: 'Budapester Zeitung', medium: 'hetilap' },

  // Magazinok
  { host: 'noklapja.hu', name: 'Nők Lapja', medium: 'magazin' },
  { host: 'bbj.hu', name: 'Budapest Business Journal', medium: 'magazin' },

  // Csak online (a regiszter itt a lap rendes nevét adja a csatorna címe helyett)
  { host: 'telex.hu', name: 'Telex', medium: 'online' },
  { host: '444.hu', name: '444', medium: 'online' },
  { host: 'index.hu', name: 'Index', medium: 'online' },
  { host: '24.hu', name: '24.hu', medium: 'online' },
  { host: 'magyarhirlap.hu', name: 'Magyar Hírlap', medium: 'online' },
  { host: 'atv.hu', name: 'ATV', medium: 'online' },
  { host: 'infostart.hu', name: 'Infostart', medium: 'online' },
  { host: 'hirklikk.hu', name: 'Hírklikk', medium: 'online' },
  { host: 'portfolio.hu', name: 'Portfolio', medium: 'online' },
  { host: 'economx.hu', name: 'Economx', medium: 'online' },
  { host: 'mfor.hu', name: 'Mfor', medium: 'online' },
  { host: 'privatbankar.hu', name: 'Privátbankár', medium: 'online' },
  { host: 'penzcentrum.hu', name: 'Pénzcentrum', medium: 'online' },
  { host: 'media1.hu', name: 'Media1', medium: 'online' },
  { host: 'qubit.hu', name: 'Qubit', medium: 'online' },
  { host: 'magyarkurir.hu', name: 'Magyar Kurír', medium: 'online' },
  { host: 'origo.hu', name: 'Origo', medium: 'online' },
  { host: 'rtl.hu', name: 'RTL', medium: 'online' },
];

const BY_HOST = new Map(MEDIA.map((m) => [m.host, m]));

/** A lap egy URL-hez (cikk vagy csatorna címe); aldomaint is felismer (pl. eletmod.index.hu). */
export function outletFor(url: string): MediaOutlet | undefined {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return undefined;
  }
  for (let h = host; h.includes('.'); h = h.slice(h.indexOf('.') + 1)) {
    const hit = BY_HOST.get(h);
    if (hit) return hit;
  }
  return undefined;
}

/** Van-e nyomtatott kiadása? */
export const isPrint = (o: MediaOutlet | undefined): boolean => Boolean(o && o.medium !== 'online');
