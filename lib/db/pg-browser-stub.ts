// Il driver `pg` gira solo sul server. lib/db è raggiungibile anche da qualche
// componente client tramite import dinamici (mai eseguiti nel browser): questo
// segnaposto evita che il bundler provi a impacchettare `pg` per il browser.
export class Pool {
  constructor() {
    throw new Error('pg is server-only');
  }
}
const pg = { Pool };
export default pg;
