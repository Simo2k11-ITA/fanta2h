package it.fanta2h.app;

import static org.junit.Assert.assertFalse;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

/** L'app deve aprirsi senza chiudersi, sulle versioni di Android dalla 7 alla 15. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = {24, 26, 28, 29, 30, 33, 34, 35})
public class AvvioTest {
    @Test
    public void siApreSenzaChiudersi() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        assertFalse(c.get().isFinishing());
        c.pause().resume().pause().stop().destroy();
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
