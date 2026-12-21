import { Icona } from '../ui'
import { LINK_APK, NOME_APK, ULTIMA_VERSIONE_ANDROID, androidNelBrowser, appAndroid, versioneAndroid } from '../piattaforma'

/** Su un telefono Android nel browser propone l'app; nell'app vecchia propone di aggiornarla. */
export default function AppAndroid() {
  const vecchia = appAndroid && versioneAndroid < ULTIMA_VERSIONE_ANDROID
  if (!androidNelBrowser && !vecchia) return null
  return (
    <section className="vetro scheda invito">
      <div className="riga-testo">
        <p className="sopratitolo">{vecchia ? 'Nuova versione dell’app' : 'Hai Android?'}</p>
        <strong>{vecchia ? 'Aggiorna l’app Fanta2H' : 'Scarica l’app Fanta2H'}</strong>
        <small className="tenue">
          {vecchia
            ? 'Scaricala e installala sopra quella che hai: resti dentro con il tuo nome.'
            : 'Si apre dall’icona come un’app vera e si aggiorna da sola. Dopo il download aprila e consenti l’installazione.'}
        </small>
      </div>
      <a className="bottone pieno" href={LINK_APK} download={NOME_APK}>
        <Icona n="scarica" size={17} /> Scarica
      </a>
    </section>
  )
}
