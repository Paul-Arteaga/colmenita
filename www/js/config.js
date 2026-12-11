/*
 * CONFIGURACIÓN DE DINERO — lo único que tienes que cambiar antes de publicar.
 *
 * 1) ADMOB_REWARDED_ID: el ID del bloque de anuncios "Bonificado" (Rewarded) que creas en AdMob.
 *    Formato: ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN
 *    Mientras uses el ID de prueba de Google (el de abajo) verás anuncios de prueba y no ganas dinero.
 *
 * 2) El ID de la APP de AdMob (ca-app-pub-XXXX~YYYY) va en android/app/src/main/AndroidManifest.xml
 *    (busca "com.google.android.gms.ads.APPLICATION_ID").
 *
 * 3) Los IDs de productos (jalea_pequena, jalea_grande, vip) deben crearse con EXACTAMENTE esos nombres
 *    en Play Console > Monetizar > Productos.
 *
 * 4) Cambia ADS_TESTING a false solo en la versión que subes a producción.
 */
window.GAME_CONFIG = {
  ADMOB_REWARDED_ID: 'ca-app-pub-3940256099942544/5224354917', // ID DE PRUEBA de Google: reemplazar
  ADS_TESTING: true,
  PRIVACY_URL: 'privacidad.html', // copia local; la misma política va publicada en la web para Play Console
  PRODUCTS: ['jalea_pequena', 'jalea_grande', 'vip'],
};
