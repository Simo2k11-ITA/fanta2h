package it.fanta2h.app;

import android.app.Application;
import android.content.Context;
import android.os.Build;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;

/**
 * Se l'app si chiude per un errore, lo scrive in un file: alla riapertura MainActivity lo mostra
 * con un tasto per condividerlo (così si può capire e correggere senza un computer collegato).
 */
public class App extends Application {

    static final String FILE_ERRORE = "ultimo-errore.txt";

    @Override
    public void onCreate() {
        super.onCreate();
        Thread.UncaughtExceptionHandler prima = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            StringWriter sw = new StringWriter();
            e.printStackTrace(new PrintWriter(sw));
            salvaErrore(this, sw.toString());
            if (prima != null) prima.uncaughtException(t, e);
        });
    }

    static void salvaErrore(Context c, String dettagli) {
        String testo = "Fanta2H " + BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")\n"
                + Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE
                + " (API " + Build.VERSION.SDK_INT + ")\n\n" + dettagli;
        try (FileOutputStream out = new FileOutputStream(new File(c.getFilesDir(), FILE_ERRORE))) {
            out.write(testo.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignorato) {
            // niente da fare
        }
    }
}
