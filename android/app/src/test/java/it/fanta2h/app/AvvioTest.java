package it.fanta2h.app;

import static org.junit.Assert.assertFalse;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/** L'app deve aprirsi senza chiudersi, sulle versioni di Android dalla 7 alla 17. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {24, 26, 28, 29, 30, 33, 34, 35, 36, 37})
public class AvvioTest {
    @Test
    public void siApreSenzaChiudersi() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        assertFalse(c.get().isFinishing());
        c.pause().resume().pause().stop().destroy();
    }

    @Test
    public void mostraLUltimoErroreERiparte() throws Exception {
        android.content.Context c0 = org.robolectric.RuntimeEnvironment.getApplication();
        App.salvaErrore(c0, "prova");
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        assertFalse(c.get().isFinishing());
        c.get().onBackPressed();
        c.pause().stop().destroy();
        new java.io.File(c0.getFilesDir(), App.FILE_ERRORE).delete();
    }

    @Test
    public void reggeRicreazioneEIndietro() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        c.recreate(); // es. cambio tema chiaro/scuro
        c.get().getWindow().getDecorView().requestApplyInsets();
        c.get().onBackPressed();
        assertFalse(c.get().isFinishing());
        c.pause().stop().destroy();
    }
}
