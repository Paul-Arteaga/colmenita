/*
 * Capa de plataforma: guardado, anuncios con recompensa (AdMob) y compras (Google Play Billing).
 * En el navegador todo funciona en "modo prueba" (anuncio simulado, compra simulada).
 * En Android usa los plugins nativos:
 *   - @capacitor-community/admob      (anuncios)
 *   - cordova-plugin-purchase         (compras, objeto global CdvPurchase)
 *   - @capacitor/preferences          (guardado)
 */
(function (root) {
  'use strict';
  const cfg = root.GAME_CONFIG || {};
  const Cap = root.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plugins = (Cap && Cap.Plugins) || {};
  const SAVE_KEY = 'colmenita_save_v2';

  // ---------- Guardado ----------
  const Storage = {
    async load() {
      try {
        if (isNative && plugins.Preferences) {
          const r = await plugins.Preferences.get({ key: SAVE_KEY });
          if (r && r.value) return r.value;
        }
      } catch (e) { /* sigue con localStorage */ }
      try { return root.localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    },
    async save(str) {
      try { root.localStorage.setItem(SAVE_KEY, str); } catch (e) { /* sin espacio */ }
      try { if (isNative && plugins.Preferences) await plugins.Preferences.set({ key: SAVE_KEY, value: str }); } catch (e) { /* nada */ }
    },
    async clear() {
      try { root.localStorage.removeItem(SAVE_KEY); } catch (e) { /* nada */ }
      try { if (isNative && plugins.Preferences) await plugins.Preferences.remove({ key: SAVE_KEY }); } catch (e) { /* nada */ }
    },
  };

  // ---------- Anuncios ----------
  const Ads = {
    ready: false,
    async init() {
      if (!isNative || !plugins.AdMob) return;
      const AdMob = plugins.AdMob;
      try {
        await AdMob.initialize({ initializeForTesting: !!cfg.ADS_TESTING, maxAdContentRating: 'General' }); // solo anuncios aptos para todo público
        // Consentimiento (obligatorio en Europa/Reino Unido; en otros países no muestra nada)
        try {
          const info = await AdMob.requestConsentInfo();
          if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') await AdMob.showConsentForm();
        } catch (e) { /* sin formulario */ }
        this.ready = true;
        this.prepare();
      } catch (e) { this.ready = false; }
    },
    async prepare() {
      if (!isNative || !plugins.AdMob) return;
      try {
        await plugins.AdMob.prepareRewardVideoAd({ adId: cfg.ADMOB_REWARDED_ID, isTesting: !!cfg.ADS_TESTING });
        this.loaded = true;
      } catch (e) { this.loaded = false; }
    },
    // Devuelve true solo si el jugador vio el anuncio completo y ganó la recompensa
    async showRewarded(ui) {
      if (!isNative || !plugins.AdMob) return ui.demoAd();
      try {
        if (!this.loaded) await this.prepare();
        const reward = await plugins.AdMob.showRewardVideoAd();
        this.loaded = false;
        this.prepare();
        return !!reward;
      } catch (e) {
        this.loaded = false;
        this.prepare();
        return false;
      }
    },
  };

  // ---------- Compras ----------
  const Billing = {
    prices: {},
    onDeliver: null,
    init(onDeliver, onPrices) {
      this.onDeliver = onDeliver;
      const CdvPurchase = root.CdvPurchase;
      if (!isNative) return;
      if (!CdvPurchase) { // el plugin de compras queda listo después de "deviceready"
        if (!this._waiting) {
          this._waiting = true;
          root.document.addEventListener('deviceready', () => this.init(onDeliver, onPrices), { once: true });
        }
        return;
      }
      const { store, ProductType, Platform } = CdvPurchase;
      store.register([
        { id: 'jalea_pequena', type: ProductType.CONSUMABLE, platform: Platform.GOOGLE_PLAY },
        { id: 'jalea_grande', type: ProductType.CONSUMABLE, platform: Platform.GOOGLE_PLAY },
        { id: 'vip', type: ProductType.NON_CONSUMABLE, platform: Platform.GOOGLE_PLAY },
      ]);
      store.when()
        .productUpdated(() => {
          for (const id of cfg.PRODUCTS) {
            const p = store.get(id, Platform.GOOGLE_PLAY);
            if (p && p.pricing) this.prices[id] = p.pricing.price;
          }
          if (onPrices) onPrices(this.prices);
        })
        .approved(tr => {
          // Para un juego chico sin servidor, se entrega al aprobarse. (Con servidor: validar el recibo primero.)
          for (const p of tr.products) {
            if (p.id === 'vip' && this._vipDelivered) continue;
            if (this.onDeliver) this.onDeliver(p.id);
            if (p.id === 'vip') this._vipDelivered = true;
          }
          tr.finish();
        });
      store.initialize([Platform.GOOGLE_PLAY]);
      this.store = store; this.Platform = Platform;
    },
    async buy(id, ui) {
      if (!this.store) {
        if (await ui.confirm(I18N.t('buyDemo'))) { this.onDeliver(id); return true; }
        return false;
      }
      const p = this.store.get(id, this.Platform.GOOGLE_PLAY);
      const offer = p && p.getOffer();
      if (!offer) return false;
      const err = await offer.order();
      return !err;
    },
    async restore() {
      if (this.store) await this.store.restorePurchases();
    },
    price(id, fallback) { return this.prices[id] || fallback; },
  };

  root.Platform = { isNative, Storage, Ads, Billing };
})(typeof globalThis !== 'undefined' ? globalThis : this);
