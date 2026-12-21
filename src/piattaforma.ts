// Da dove si sta usando Fanta2H: app Android (.apk), app sulla Home dell'iPhone, o browser.
// L'app Android è un guscio che apre questo stesso sito: si riconosce dallo user agent
// ("Fanta2H-Android/<versione>") e offre il ponte window.Fanta2HAndroid.

/** La versione del guscio Android pubblicata in public/fanta2h.apk (= versionCode in android/app/build.gradle). */
export const ULTIMA_VERSIONE_ANDROID = 3
// ?v= e il nome con la versione: il telefono non riusa il file vecchio (dalla cache o dai Download)
export const LINK_APK = `${import.meta.env.BASE_URL}fanta2h.apk?v=${ULTIMA_VERSIONE_ANDROID}`
export const NOME_APK = `Fanta2H-${ULTIMA_VERSIONE_ANDROID}.apk`

declare global {
  interface Window {
    Fanta2HAndroid?: { versione(): number; condividi(testo: string): void; riprova(): void }
    /** Chiamata dal tasto "indietro" di Android: true se ha chiuso qualcosa nel sito. */
    fanta2hIndietro?: () => boolean
  }
}

const ua = navigator.userAgent
const m = ua.match(/Fanta2H-Android\/(\d+)/)

/** Versione dell'app Android in uso (0 = non è l'app Android). */
export const versioneAndroid = m ? Number(m[1]) : 0
export const appAndroid = versioneAndroid > 0
/** Aperta dall'icona sulla Home dell'iPhone (non da Safari). */
export const appIPhone =
  !appAndroid &&
  ((navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches)
/** Telefono Android che usa il browser: gli si propone l'app. */
export const androidNelBrowser = !appAndroid && /Android/i.test(ua)

export type Dispositivo = 'android' | 'iphone' | 'web'
export const dispositivo: Dispositivo = appAndroid ? 'android' : appIPhone ? 'iphone' : 'web'

export const NOMI_DISPOSITIVO: Record<Dispositivo, string> = {
  android: 'App Android',
  iphone: 'App iPhone',
  web: 'Browser',
}

/** Classi su <html> per lo stile: "app" quando non c'è la barra del browser, "app-android" nell'apk. */
export function segnaPiattaforma() {
  const c = document.documentElement.classList
  if (appAndroid) c.add('app', 'app-android')
  else if (appIPhone) c.add('app')
}
