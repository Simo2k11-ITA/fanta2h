package it.fanta2h.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;

/**
 * Fanta2H per Android: un guscio leggero che apre il sito dell'app.
 * Tutto il resto (schermate, regole, novità) arriva dal sito: quando il sito si aggiorna,
 * si aggiorna anche l'app, senza installare niente. Il sito riconosce l'app dallo user agent
 * ("Fanta2H-Android/<versione>") e può usare il ponte window.Fanta2HAndroid.
 */
public class MainActivity extends Activity {

    static final String SITO = "https://simo2k11-ita.github.io/fanta2h/";
    private static final String HOST = "simo2k11-ita.github.io";
    private static final String PERCORSO = "/fanta2h";

    private static final int SCEGLI_FILE = 1;
    /** Dopo tanto tempo in background si ricarica il sito, così prende l'ultima versione. */
    private static final long RICARICA_DOPO_MS = 60 * 60 * 1000;

    private WebView web;
    private ValueCallback<Uri[]> fileScelti;
    private long inPausaDa = 0;
    private boolean suErrore = false;
    private boolean pulisciStoria = false;
    private float alto = 0, basso = 0; // spazio di barra di stato e barra di navigazione, in px CSS

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle stato) {
        super.onCreate(stato);

        // l'ultima volta si è chiusa per un errore: lo mostra (prima di rifare quello che l'ha fatta chiudere)
        File errore = new File(getFilesDir(), App.FILE_ERRORE);
        if (errore.exists()) {
            mostraErrore(errore);
            return;
        }

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        try {
            web = new WebView(this);
        } catch (Exception e) {
            // "Android System WebView" mancante, disattivato o in aggiornamento
            App.salvaErrore(this, "Non riesco ad avviare il motore web (Android System WebView): "
                    + "aggiornalo o riattivalo dal Play Store.\n\n" + Log.getStackTraceString(e));
            recreate();
            return;
        }
        web.setBackgroundColor(Color.TRANSPARENT); // sotto c'è il colore del tema: niente lampo bianco
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // il login resta salvato (localStorage)
        s.setAllowFileAccess(false);
        s.setTextZoom(100); // come su iPhone: la grafica non si deforma con il carattere grande di sistema
        s.setUserAgentString(s.getUserAgentString() + " Fanta2H-Android/" + BuildConfig.VERSION_CODE);
        CookieManager.getInstance().setAcceptCookie(true);

        web.addJavascriptInterface(new Ponte(), "Fanta2HAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        FrameLayout radice = new FrameLayout(this);
        radice.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        radice.setOnApplyWindowInsetsListener(this::bordi);
        setContentView(radice);
        schermoIntero(); // dopo setContentView: prima la finestra non esiste ancora (Android 11+ si chiudeva)

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::indietro);
        }

        if (stato == null || web.restoreState(stato) == null) apri(linkDa(getIntent()));
    }

    // ───────── l'ultimo errore, da mandare a chi sistema l'app ─────────

    private void mostraErrore(File f) {
        String testo;
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            testo = b.toString("UTF-8");
        } catch (Exception e) {
            testo = "Errore sconosciuto";
        }
        final String dettagli = testo;
        float d = getResources().getDisplayMetrics().density;
        int pad = Math.round(20 * d);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(pad, pad, pad, pad);
        col.setFitsSystemWindows(true);

        TextView titolo = new TextView(this);
        titolo.setText("L'app si è chiusa per un errore");
        titolo.setTextSize(22);
        col.addView(titolo);

        TextView spiega = new TextView(this);
        spiega.setText("Tocca «Condividi l'errore» e mandalo a chi sistema Fanta2H. Poi tocca «Riapri».");
        spiega.setPadding(0, pad / 2, 0, pad / 2);
        col.addView(spiega);

        Button condividi = new Button(this);
        condividi.setText("Condividi l'errore");
        condividi.setOnClickListener(v -> {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, dettagli);
            startActivity(Intent.createChooser(i, null));
        });
        col.addView(condividi);

        Button riapri = new Button(this);
        riapri.setText("Riapri");
        riapri.setOnClickListener(v -> {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            recreate();
        });
        col.addView(riapri);

        TextView testoErrore = new TextView(this);
        testoErrore.setText(dettagli);
        testoErrore.setTextIsSelectable(true);
        testoErrore.setTextSize(12);
        testoErrore.setTypeface(android.graphics.Typeface.MONOSPACE);
        testoErrore.setPadding(0, pad, 0, 0);
        ScrollView scorri = new ScrollView(this);
        scorri.addView(testoErrore);
        col.addView(scorri, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));

        setContentView(col);
    }

    // ───────── schermo: il sito disegna anche sotto le barre, come su iPhone ─────────

    private void schermoIntero() {
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);

        // ora e batteria sempre bianche (il sito mette una leggera ombra scura dietro);
        // la barra dei gesti in basso segue il tema chiaro/scuro
        boolean scuro = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsAppearance(scuro ? 0 : WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        } else {
            int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
            if (!scuro && Build.VERSION.SDK_INT >= 26) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            getWindow().getDecorView().setSystemUiVisibility(f);
        }
    }

    /** Le barre di sistema diventano variabili CSS per il sito; la tastiera invece rimpicciolisce la pagina. */
    private WindowInsets bordi(View v, WindowInsets in) {
        int su, giu, sx, dx, tastiera;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets barre = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets ime = in.getInsets(WindowInsets.Type.ime());
            su = barre.top;
            giu = barre.bottom;
            sx = barre.left;
            dx = barre.right;
            tastiera = ime.bottom;
        } else {
            su = in.getSystemWindowInsetTop();
            sx = in.getSystemWindowInsetLeft();
            dx = in.getSystemWindowInsetRight();
            giu = in.getStableInsetBottom(); // la barra di navigazione, senza tastiera
            int conTastiera = in.getSystemWindowInsetBottom();
            tastiera = conTastiera > giu ? conTastiera : 0;
        }
        v.setPadding(sx, 0, dx, tastiera);
        float d = getResources().getDisplayMetrics().density;
        alto = su / d;
        basso = tastiera > 0 ? 0 : giu / d;
        passaBordi();
        return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
    }

    private void passaBordi() {
        if (web == null) return;
        web.evaluateJavascript(String.format(Locale.ROOT,
                "(function(s){s.setProperty('--android-top','%.1fpx');s.setProperty('--android-bottom','%.1fpx')})"
                        + "(document.documentElement.style)", alto, basso), null);
    }

    // ───────── navigazione ─────────

    private String linkDa(Intent i) {
        Uri u = i == null ? null : i.getData();
        return u != null && nostro(u) ? u.toString() : SITO;
    }

    private static boolean nostro(Uri u) {
        String p = u.getPath();
        return "https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost())
                && p != null && p.startsWith(PERCORSO);
    }

    /** Chiede sempre al sito se la pagina è cambiata (le immagini e il codice restano in cache). */
    private void apri(String url) {
        suErrore = false;
        web.loadUrl(url, Collections.singletonMap("Cache-Control", "no-cache"));
    }

    private void indietro() {
        if (web == null) {
            finish();
            return;
        }
        // prima chiude un foglio aperto nel sito (profilo, segnalazione…), poi torna indietro, poi esce
        web.evaluateJavascript("(window.fanta2hIndietro&&window.fanta2hIndietro())?1:0", r -> {
            if ("1".equals(r)) return;
            if (web.canGoBack() && !suErrore) web.goBack();
            else moveTaskToBack(true);
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        indietro(); // Android 12 e precedenti
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        Uri u = i.getData();
        if (web != null && u != null && nostro(u)) apri(u.toString());
    }

    private void esterno(Uri u) {
        try {
            Intent i = "intent".equals(u.getScheme())
                    ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME)
                    : new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.setComponent(null); // un link non può scegliere da solo quale parte di un'altra app aprire
            i.setSelector(null);
            startActivity(i);
        } catch (Exception ignorato) {
            // nessuna app sa aprirlo
        }
    }

    private void mostraErrore() {
        suErrore = true;
        try (InputStream in = getResources().openRawResource(R.raw.offline)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) b.write(buf, 0, n);
            web.loadDataWithBaseURL(null, b.toString("UTF-8"), "text/html", "UTF-8", null);
        } catch (Exception ignorato) {
            web.loadData("Niente connessione", "text/plain", "UTF-8");
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (nostro(u)) return false;
            esterno(u); // WhatsApp, link esterni… si aprono nella loro app
            return true;
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (r.isForMainFrame()) mostraErrore();
        }

        /** Il motore web si è chiuso: senza questo si chiuderebbe tutta l'app. */
        @Override
        @android.annotation.TargetApi(26) // Android la chiama solo dalla 8.0 in su
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            App.salvaErrore(MainActivity.this, "Il motore web si è chiuso"
                    + (d.didCrash() ? " per un errore." : " (memoria del telefono piena)."));
            if (web != null) {
                ((android.view.ViewGroup) web.getParent()).removeView(web);
                web.destroy();
                web = null;
            }
            recreate();
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (pulisciStoria && !suErrore) {
                pulisciStoria = false;
                v.clearHistory(); // "indietro" non deve tornare alla pagina senza connessione
            }
            passaBordi();
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileScelti != null) fileScelti.onReceiveValue(null);
            fileScelti = cb;
            try {
                startActivityForResult(p.createIntent(), SCEGLI_FILE); // la foto profilo
            } catch (ActivityNotFoundException e) {
                fileScelti = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int codice, int esito, Intent dati) {
        if (codice == SCEGLI_FILE && fileScelti != null) {
            fileScelti.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(esito, dati));
            fileScelti = null;
        } else {
            super.onActivityResult(codice, esito, dati);
        }
    }

    /** Quello che il sito può chiedere all'app: window.Fanta2HAndroid.… */
    private class Ponte {
        @JavascriptInterface
        public int versione() {
            return BuildConfig.VERSION_CODE;
        }

        /** Il foglio di condivisione di Android (WhatsApp, Telegram…). */
        @JavascriptInterface
        public void condividi(String testo) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, testo);
                startActivity(Intent.createChooser(i, null));
            });
        }

        @JavascriptInterface
        public void riprova() {
            runOnUiThread(() -> {
                pulisciStoria = true;
                apri(SITO);
            });
        }
    }

    // ───────── ciclo di vita ─────────

    @Override
    protected void onPause() {
        super.onPause();
        if (web == null) return;
        web.onPause();
        inPausaDa = SystemClock.elapsedRealtime();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web == null) return;
        web.onResume();
        if (inPausaDa > 0 && SystemClock.elapsedRealtime() - inPausaDa > RICARICA_DOPO_MS) {
            pulisciStoria = true;
            apri(SITO);
        } else if (suErrore) {
            pulisciStoria = true;
            apri(SITO); // magari nel frattempo è tornata la connessione
        }
        inPausaDa = 0;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
